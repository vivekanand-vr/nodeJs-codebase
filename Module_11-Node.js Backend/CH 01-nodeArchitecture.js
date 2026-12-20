/*
 * ============================================================
 *  CH 01 - Node.js Architecture: V8, libuv & the Thread Pool
 * ============================================================
 *
 *  THEORY:
 *  -------
 *  Node.js = V8 (runs your JS) + libuv (async I/O & event loop) +
 *  C++ bindings + a standard library of core modules (fs, http, ...).
 *
 *   ┌──────────────────────────────────────────────────────────────┐
 *   │                 YOUR JAVASCRIPT (single thread)              │
 *   ├──────────────────────────────────────────────────────────────┤
 *   │  Node core modules (fs, http, crypto, stream, events ...)    │
 *   ├───────────────────────────┬──────────────────────────────────┤
 *   │ V8 engine                 │ libuv                            │
 *   │  - JIT compiles JS        │  - event loop                    │
 *   │  - heap & GC              │  - OS async I/O (epoll/kqueue/   │
 *   │                           │    IOCP) for NETWORK sockets     │
 *   │                           │  - THREAD POOL (default 4) for   │
 *   │                           │    fs, dns.lookup, crypto, zlib  │
 *   └───────────────────────────┴──────────────────────────────────┘
 *
 *  WHY NODE SCALES FOR I/O:
 *   One thread handles thousands of connections because it never WAITS:
 *   it starts an I/O operation, registers a callback, and moves on.
 *   The OS / thread pool does the waiting.
 *
 *  WHERE NODE STRUGGLES:
 *   CPU-heavy work in JS (image processing, big JSON.parse, crypto in JS,
 *   tight loops) BLOCKS the single thread → every request waits.
 *   → offload to worker_threads, child processes, queues, or native code.
 *
 *  KEY POINTS:
 *  -----------
 *  - "Non-blocking" APIs (fs.readFile) vs "blocking" (fs.readFileSync):
 *    sync APIs are fine at startup, NEVER inside request handlers.
 *  - UV_THREADPOOL_SIZE (max 1024) controls thread-pool size; it must be
 *    set before the pool is first used.
 *  - Network I/O does NOT use the thread pool; it uses OS async APIs.
 * ============================================================
 */

const crypto = require("node:crypto");
const fs = require("node:fs");
const os = require("node:os");

async function main() {
  // ─── 1. RUNTIME INFO ───────────────────────────────────────

  console.log("versions:", Object.keys(process.versions).filter((k) => ["node", "v8", "uv"].includes(k)));
  // Output: versions: [ 'node', 'uv', 'v8' ]  (order may vary)
  console.log("CPU cores available:", os.availableParallelism() > 0); // Output: CPU cores available: true
  console.log("platform:", typeof process.platform); // Output: platform: string

  // ─── 2. BLOCKING vs NON-BLOCKING ───────────────────────────

  const order = [];
  order.push("start");
  fs.readFile(__filename, () => order.push("async read done")); // handed to the thread pool
  const sync = fs.readFileSync(__filename);                    // blocks right here
  order.push(`sync read done (${sync.length > 0})`);
  order.push("end of script");
  await new Promise((r) => setTimeout(r, 50));
  console.log(order.join(" → "));
  // Output: start → sync read done (true) → end of script → async read done

  // ─── 3. THE THREAD POOL IN ACTION ──────────────────────────

  // pbkdf2 is CPU-heavy and runs on libuv's thread pool (default size 4).
  const hash = () =>
    new Promise((resolve) => {
      const t = Date.now();
      crypto.pbkdf2("secret", "salt", 200_000, 64, "sha512", () => resolve(Date.now() - t));
    });

  const single = await hash();
  const t0 = Date.now();
  const four = await Promise.all([hash(), hash(), hash(), hash()]);
  const fourTotal = Date.now() - t0;
  // 4 hashes run IN PARALLEL on 4 pool threads → total ≈ one hash, not 4×
  console.log("4 parallel hashes ≈ time of 1:", fourTotal < single * 3); // Output: ... true
  console.log("each finished:", four.length); // Output: each finished: 4

  // ─── 4. BLOCKING THE MAIN THREAD ───────────────────────────

  let ticks = 0;
  const interval = setInterval(() => ticks++, 10);
  crypto.pbkdf2Sync("secret", "salt", 300_000, 64, "sha512"); // SYNC version → main thread busy
  const ticksWhileBlocked = ticks;
  await new Promise((r) => setTimeout(r, 50));
  clearInterval(interval);
  console.log("timer ticks while blocked:", ticksWhileBlocked); // Output: timer ticks while blocked: 0
  console.log("ticks after unblocking > 0:", ticks > 0);       // Output: ticks after unblocking > 0: true

  // ─── 5. NETWORK I/O DOESN'T NEED THE POOL ──────────────────

  /*
     http.createServer handles 10,000 idle keep-alive sockets on ONE thread:
     libuv registers each socket with epoll/kqueue/IOCP and is notified only
     when data arrives. No thread per connection (unlike classic Apache/Java).
  */

  // ─── 6. WHAT RUNS WHERE (cheat sheet) ──────────────────────

  const whereItRuns = {
    "JSON.parse / your loops": "main thread (V8)",
    "fs.readFile / fs.promises": "libuv thread pool",
    "crypto.pbkdf2 / scrypt / randomBytes(async)": "libuv thread pool",
    "zlib.gzip (async)": "libuv thread pool",
    "dns.lookup": "libuv thread pool",
    "dns.resolve / net / http sockets": "OS async I/O (no pool)",
    "setTimeout / setImmediate": "event loop (timers/check phases)",
    "worker_threads": "separate V8 isolates on new threads",
  };
  console.table(whereItRuns);

  // ─── 7. MEMORY OF THE PROCESS ──────────────────────────────

  const { rss, heapUsed, heapTotal, external } = process.memoryUsage();
  console.log("heapUsed <= heapTotal <= rss:", heapUsed <= heapTotal && heapTotal <= rss, typeof external);
  // Output: heapUsed <= heapTotal <= rss: true number
}

main();
