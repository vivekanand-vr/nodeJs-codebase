/*
 * ============================================================
 *  CH 04 - Async Patterns: Concurrency Limits, Retry, Timeouts,
 *          Cancellation (AbortController), Queues
 * ============================================================
 *
 *  THEORY:
 *  -------
 *  Knowing promises isn't enough in production — you need patterns to
 *  CONTROL async work:
 *
 *  ┌──────────────────────┬─────────────────────────────────────────────┐
 *  │ Pattern              │ Problem it solves                           │
 *  ├──────────────────────┼─────────────────────────────────────────────┤
 *  │ Sequential loop      │ order matters / rate-limited APIs           │
 *  │ Parallel (all)       │ independent work, fastest total time        │
 *  │ Concurrency limit    │ 10k jobs but DB/API allows only N at once   │
 *  │ Retry + backoff      │ flaky networks, 503s, transient failures    │
 *  │ Timeout              │ never wait forever on a hung dependency     │
 *  │ AbortController      │ cancel stale requests (typeahead, unmount)  │
 *  │ Memoised promise     │ dedupe identical in-flight requests         │
 *  │ Async queue          │ process jobs one-by-one / in order          │
 *  └──────────────────────┴─────────────────────────────────────────────┘
 *
 *  KEY POINTS:
 *  -----------
 *  - forEach does NOT await — use for...of for sequential async work.
 *  - Exponential backoff + JITTER avoids "thundering herd" retries.
 *  - Only retry IDEMPOTENT operations (GET, PUT) or use idempotency keys.
 *  - AbortSignal is the standard cancellation token: fetch, Node streams,
 *    timers/promises, events.once and addEventListener all accept it.
 * ============================================================
 */

const sleep = (ms, signal) =>
  new Promise((resolve, reject) => {
    const t = setTimeout(resolve, ms);
    signal?.addEventListener("abort", () => {
      clearTimeout(t);
      reject(signal.reason);
    }, { once: true });
  });

const fakeApi = (id, ms = 20) => sleep(ms).then(() => `item-${id}`);

async function main() {
  // ─── 1. forEach DOES NOT WAIT ──────────────────────────────

  const order = [];
  [3, 1, 2].forEach(async (n) => {
    await sleep(n * 5);
    order.push(n);
  });
  order.push("after forEach"); // runs immediately
  await sleep(30);
  console.log(order); // Output: [ 'after forEach', 1, 2, 3 ]

  // ─── 2. SEQUENTIAL vs PARALLEL ─────────────────────────────

  const ids = [1, 2, 3];
  let t = Date.now();
  const seq = [];
  for (const id of ids) seq.push(await fakeApi(id)); // one after another
  const seqMs = Date.now() - t;

  t = Date.now();
  const par = await Promise.all(ids.map((id) => fakeApi(id)));
  const parMs = Date.now() - t;
  console.log(seq, par.join(","), seqMs > parMs); // Output: [ 'item-1', 'item-2', 'item-3' ] item-1,item-2,item-3 true

  // ─── 3. CONCURRENCY LIMIT (p-limit style) ──────────────────

  function pLimit(limit) {
    let active = 0;
    const queue = [];
    const next = () => {
      if (active >= limit || queue.length === 0) return;
      active++;
      const { fn, resolve, reject } = queue.shift();
      fn().then(resolve, reject).finally(() => {
        active--;
        next();
      });
    };
    return (fn) =>
      new Promise((resolve, reject) => {
        queue.push({ fn, resolve, reject });
        next();
      });
  }

  const limit = pLimit(2);
  let running = 0;
  let peak = 0;
  const tasks = Array.from({ length: 6 }, (_, i) =>
    limit(async () => {
      running++;
      peak = Math.max(peak, running);
      await sleep(10);
      running--;
      return i;
    })
  );
  console.log(await Promise.all(tasks), "peak concurrency:", peak); // Output: [ 0, 1, 2, 3, 4, 5 ] peak concurrency: 2

  // ─── 4. BATCHING (chunks of N) ─────────────────────────────

  async function inBatches(items, size, worker) {
    const results = [];
    for (let i = 0; i < items.length; i += size) {
      const batch = items.slice(i, i + size);
      results.push(...(await Promise.all(batch.map(worker))));
    }
    return results;
  }
  console.log(await inBatches([1, 2, 3, 4, 5], 2, (n) => fakeApi(n, 5))); // Output: [ 'item-1', 'item-2', 'item-3', 'item-4', 'item-5' ]

  // ─── 5. RETRY WITH EXPONENTIAL BACKOFF + JITTER ────────────

  async function retry(fn, { retries = 3, baseMs = 10, factor = 2, onRetry } = {}) {
    let attempt = 0;
    while (true) {
      try {
        return await fn(attempt);
      } catch (err) {
        if (attempt >= retries) throw err;
        const backoff = baseMs * factor ** attempt;
        const jitter = Math.random() * backoff * 0.2;
        onRetry?.(attempt + 1, err);
        await sleep(backoff + jitter);
        attempt++;
      }
    }
  }

  let calls = 0;
  const flaky = async () => {
    calls++;
    if (calls < 3) throw new Error(`503 (call ${calls})`);
    return "success";
  };
  const result = await retry(flaky, { onRetry: (n, e) => console.log(`retry #${n} after ${e.message}`) });
  console.log(result); // Output: retry #1 after 503 (call 1) / retry #2 after 503 (call 2) / success

  // ─── 6. TIMEOUT WITH AbortSignal.timeout ───────────────────

  try {
    await sleep(100, AbortSignal.timeout(20));
  } catch (e) {
    console.log(e.name); // Output: TimeoutError
  }

  // ─── 7. MANUAL CANCELLATION WITH AbortController ───────────

  const controller = new AbortController();
  const work = sleep(100, controller.signal).then(
    () => "finished",
    (reason) => `cancelled: ${reason.name}`
  );
  setTimeout(() => controller.abort(), 10);
  console.log(await work); // Output: cancelled: AbortError

  // Combine signals: user cancel OR timeout, whichever first
  const userCancel = new AbortController();
  const combined = AbortSignal.any([userCancel.signal, AbortSignal.timeout(15)]);
  try {
    await sleep(100, combined);
  } catch (e) {
    console.log("combined:", e.name); // Output: combined: TimeoutError
  }

  // ─── 8. LATEST-ONLY (typeahead search) ─────────────────────

  let currentController;
  async function search(query) {
    currentController?.abort(); // cancel the previous in-flight search
    currentController = new AbortController();
    try {
      await sleep(20, currentController.signal);
      return `results for "${query}"`;
    } catch {
      return `"${query}" aborted`;
    }
  }
  const searches = await Promise.all([search("j"), search("ja"), search("jav")]);
  console.log(searches); // Output: [ '"j" aborted', '"ja" aborted', 'results for "jav"' ]

  // ─── 9. DEDUPE IN-FLIGHT REQUESTS (promise memoisation) ────

  const inFlight = new Map();
  let networkCalls = 0;
  function getUser(id) {
    if (!inFlight.has(id)) {
      networkCalls++;
      const p = fakeApi(id, 10).finally(() => inFlight.delete(id));
      inFlight.set(id, p);
    }
    return inFlight.get(id);
  }
  await Promise.all([getUser(7), getUser(7), getUser(7)]);
  console.log("network calls:", networkCalls); // Output: network calls: 1

  // ─── 10. SERIAL ASYNC QUEUE ────────────────────────────────

  class AsyncQueue {
    #tail = Promise.resolve();
    push(job) {
      const run = this.#tail.then(job);
      this.#tail = run.catch(() => {}); // a failing job must not block the queue
      return run;
    }
  }
  const q = new AsyncQueue();
  const log = [];
  q.push(async () => { await sleep(15); log.push("A"); });
  q.push(async () => { throw new Error("B failed"); }).catch((e) => log.push(e.message));
  await q.push(async () => { log.push("C"); });
  console.log(log); // Output: [ 'A', 'B failed', 'C' ]

  // ─── 11. ASYNC ERROR AGGREGATION ───────────────────────────

  const settled = await Promise.allSettled([fakeApi(1, 5), Promise.reject(new Error("x"))]);
  const report = { ok: settled.filter((s) => s.status === "fulfilled").length, failed: settled.length - 1 };
  console.log(report); // Output: { ok: 1, failed: 1 }
}

main();
