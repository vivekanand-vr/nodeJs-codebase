/*
 * ============================================================
 *  CH 14 - Caching & Background Job Queues
 * ============================================================
 *
 *  THEORY:
 *  -------
 *  CACHING stores the result of expensive work (DB queries, API calls,
 *  rendering) closer/faster so the next request is cheap.
 *
 *  CACHE LAYERS:  browser → CDN → reverse proxy → app memory → Redis → DB
 *
 *  STRATEGIES:
 *  ┌──────────────────┬──────────────────────────────────────────────────┐
 *  │ Cache-aside      │ app reads cache; on miss reads DB, then fills    │
 *  │ (lazy loading)   │ cache. Most common.                              │
 *  │ Write-through    │ write DB and cache together                      │
 *  │ Write-behind     │ write cache, flush to DB later (risky)           │
 *  │ TTL expiry       │ entries expire after N seconds                   │
 *  │ Invalidation     │ delete/update keys when the data changes         │
 *  └──────────────────┴──────────────────────────────────────────────────┘
 *  "There are only two hard things in CS: cache invalidation and naming things."
 *
 *  PITFALLS:
 *   - Stampede / thundering herd: a hot key expires → 1000 requests hit
 *     the DB at once. Fix: request coalescing (single-flight), jittered TTLs.
 *   - Stale data: pick TTLs per data type; invalidate on writes.
 *   - In-process caches are PER INSTANCE — use Redis when you run many pods.
 *
 *  QUEUES move slow/unreliable work OUT of the request path:
 *   request → enqueue job → respond 202 Accepted → worker processes later
 *   Examples: emails, image processing, webhooks, reports, payments sync.
 *   Libraries: BullMQ (Redis), RabbitMQ, SQS, Kafka (streams).
 *   Must-haves: retries with backoff, idempotency, dead-letter queue (DLQ),
 *   concurrency limits, visibility/locks so two workers don't run one job.
 * ============================================================
 */

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// A slow "database"
let dbCalls = 0;
const fakeDb = {
  async getProduct(id) {
    dbCalls++;
    await sleep(30);
    return { id, name: `Product ${id}`, price: 100 * id };
  },
};

// ─── 1. A REDIS-LIKE IN-MEMORY CACHE WITH TTL ────────────────

class TtlCache {
  #store = new Map();
  get(key) {
    const entry = this.#store.get(key);
    if (!entry) return undefined;
    if (entry.expiresAt <= Date.now()) {
      this.#store.delete(key);
      return undefined;
    }
    return entry.value;
  }
  set(key, value, ttlMs) {
    const jitter = Math.floor(Math.random() * ttlMs * 0.1); // spread expirations → avoid stampedes
    this.#store.set(key, { value, expiresAt: Date.now() + ttlMs + jitter });
  }
  del(key) {
    return this.#store.delete(key);
  }
  delByPrefix(prefix) {
    for (const k of this.#store.keys()) if (k.startsWith(prefix)) this.#store.delete(k);
  }
}
const cache = new TtlCache();

async function main() {
  // ─── 2. CACHE-ASIDE ────────────────────────────────────────

  async function getProduct(id) {
    const key = `product:${id}`;
    const hit = cache.get(key);
    if (hit) return { ...hit, source: "cache" };
    const fresh = await fakeDb.getProduct(id);
    cache.set(key, fresh, 1_000);
    return { ...fresh, source: "db" };
  }

  console.log((await getProduct(1)).source); // Output: db
  console.log((await getProduct(1)).source); // Output: cache
  await sleep(1_150);                        // TTL (+ up to 10% jitter) passes
  console.log((await getProduct(1)).source); // Output: db

  // ─── 3. INVALIDATION ON WRITE ──────────────────────────────

  async function updatePrice(id, price) {
    // 1) write the DB  2) delete the cache key (next read repopulates)
    cache.del(`product:${id}`);
    cache.delByPrefix("products:list"); // derived/list caches too!
    return { id, price };
  }
  await getProduct(2);
  await updatePrice(2, 999);
  console.log((await getProduct(2)).source); // Output: db

  // ─── 4. STAMPEDE PROTECTION — SINGLE-FLIGHT ────────────────

  dbCalls = 0;
  const inFlight = new Map();
  async function getProductCoalesced(id) {
    const key = `product:${id}`;
    const hit = cache.get(key);
    if (hit) return hit;
    if (!inFlight.has(key)) {
      inFlight.set(
        key,
        fakeDb.getProduct(id).then((v) => {
          cache.set(key, v, 5_000);
          return v;
        }).finally(() => inFlight.delete(key))
      );
    }
    return inFlight.get(key);
  }
  await Promise.all(Array.from({ length: 100 }, () => getProductCoalesced(7))); // 100 concurrent requests
  console.log("DB calls for 100 concurrent misses:", dbCalls); // Output: DB calls for 100 concurrent misses: 1

  // ─── 5. MEMOIZE ANY ASYNC FUNCTION ─────────────────────────

  const cached = (fn, { ttlMs, key = (...a) => JSON.stringify(a) }) => {
    const c = new TtlCache();
    return async (...args) => {
      const k = key(...args);
      const v = c.get(k);
      if (v !== undefined) return v;
      const result = await fn(...args);
      c.set(k, result, ttlMs);
      return result;
    };
  };
  let rateCalls = 0;
  const getExchangeRate = cached(async (from, to) => (rateCalls++, from === "USD" && to === "INR" ? 83.2 : 1), { ttlMs: 60_000 });
  await getExchangeRate("USD", "INR");
  await getExchangeRate("USD", "INR");
  console.log("exchange-rate API calls:", rateCalls); // Output: exchange-rate API calls: 1

  // ─── 6. A JOB QUEUE WITH RETRIES, BACKOFF & DLQ ────────────

  class JobQueue {
    #jobs = [];
    #handlers = new Map();
    #active = 0;
    #seenIds = new Set(); // queued, running OR finished — a running job is no longer in #jobs!
    deadLetter = [];
    completed = [];
    constructor({ concurrency = 2, maxAttempts = 3, baseDelayMs = 20 } = {}) {
      Object.assign(this, { concurrency, maxAttempts, baseDelayMs });
    }
    process(type, handler) {
      this.#handlers.set(type, handler);
    }
    add(type, data, { jobId = crypto.randomUUID() } = {}) {
      if (this.#seenIds.has(jobId)) return jobId; // idempotent enqueue (dedupe by jobId)
      this.#seenIds.add(jobId);
      this.#jobs.push({ id: jobId, type, data, attempts: 0, runAt: Date.now() });
      this.#tick();
      return jobId;
    }
    #tick() {
      while (this.#active < this.concurrency) {
        const idx = this.#jobs.findIndex((j) => j.runAt <= Date.now());
        if (idx === -1) break;
        const [job] = this.#jobs.splice(idx, 1);
        this.#run(job);
      }
      if (this.#jobs.length) setTimeout(() => this.#tick(), 5);
    }
    async #run(job) {
      this.#active++;
      job.attempts++;
      try {
        await this.#handlers.get(job.type)(job.data, job);
        this.completed.push(job.id);
      } catch (err) {
        if (job.attempts >= this.maxAttempts) {
          this.deadLetter.push({ id: job.id, error: err.message }); // inspect & replay manually
        } else {
          job.runAt = Date.now() + this.baseDelayMs * 2 ** (job.attempts - 1); // exponential backoff
          this.#jobs.push(job);
        }
      } finally {
        this.#active--;
        this.#tick();
      }
    }
    async drain() {
      while (this.#jobs.length || this.#active) await sleep(10);
    }
  }

  const queue = new JobQueue({ concurrency: 2 });
  const sent = [];
  let flakyAttempts = 0;
  queue.process("email", async ({ to }, job) => {
    await sleep(5);
    if (to === "flaky@x.com" && ++flakyAttempts < 3) throw new Error("SMTP timeout"); // succeeds on attempt 3
    if (to === "bounce@x.com") throw new Error("mailbox does not exist");
    sent.push(`${to} (attempt ${job.attempts})`);
  });

  queue.add("email", { to: "ana@x.com" }, { jobId: "welcome:ana" });
  queue.add("email", { to: "ana@x.com" }, { jobId: "welcome:ana" }); // duplicate → ignored
  queue.add("email", { to: "flaky@x.com" });
  queue.add("email", { to: "bounce@x.com" });
  console.log("HTTP response: 202 Accepted (work continues in background)");
  await queue.drain();
  console.log("sent:", sent.sort()); // Output: sent: [ 'ana@x.com (attempt 1)', 'flaky@x.com (attempt 3)' ]
  console.log("dead letters:", queue.deadLetter.map((d) => d.error)); // Output: dead letters: [ 'mailbox does not exist' ]

  // ─── 7. REDIS & BullMQ (reference) ─────────────────────────

  /*
     // cache-aside with ioredis
     const cached = await redis.get(`product:${id}`);
     if (cached) return JSON.parse(cached);
     const product = await db.product.findUnique({ where: { id } });
     await redis.set(`product:${id}`, JSON.stringify(product), "EX", 300);

     // BullMQ
     const queue = new Queue("email", { connection });
     await queue.add("welcome", { userId }, { attempts: 5, backoff: { type: "exponential", delay: 1000 }, jobId: `welcome:${userId}` });
     new Worker("email", async (job) => sendEmail(job.data), { connection, concurrency: 10 });

     // HTTP caching headers for CDNs/browsers
     res.set("Cache-Control", "public, max-age=60, stale-while-revalidate=300");
  */
}

main();
