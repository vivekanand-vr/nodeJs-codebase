/*
 * ============================================================
 *  CH 16 - Concurrency: worker_threads, child_process & cluster
 * ============================================================
 *
 *  THEORY:
 *  -------
 *  Your JS runs on ONE thread. To use more CPU cores:
 *
 *  ┌──────────────────┬─────────────────────────────┬──────────────────────────────┐
 *  │ Tool             │ What it is                  │ Use for                      │
 *  ├──────────────────┼─────────────────────────────┼──────────────────────────────┤
 *  │ worker_threads   │ extra V8 isolates (threads) │ CPU-heavy JS: hashing,       │
 *  │                  │ in the SAME process; message│ image/PDF processing, parsing│
 *  │                  │ passing, can SHARE memory   │ big files, ML inference      │
 *  │ child_process    │ separate OS PROCESSES       │ running other programs       │
 *  │                  │ (spawn/exec/execFile/fork)  │ (ffmpeg, git, python)        │
 *  │ cluster          │ N copies of your server     │ use all cores for HTTP       │
 *  │                  │ sharing one port            │ (or let PM2/K8s replicas do  │
 *  │                  │                             │ it instead)                  │
 *  └──────────────────┴─────────────────────────────┴──────────────────────────────┘
 *
 *  COMMUNICATION:
 *   - postMessage / 'message' events (data is COPIED via structured clone)
 *   - transfer lists move ArrayBuffers with zero copy
 *   - SharedArrayBuffer + Atomics for true shared memory (advanced)
 *
 *  KEY POINTS:
 *  -----------
 *  - Workers are NOT free (~ms to start, MBs of memory) → use a POOL
 *    (piscina) instead of one worker per request.
 *  - Workers don't help I/O-bound code — Node's async I/O already does.
 *  - Never pass user input into exec() (shell!) — use execFile/spawn with args.
 * ============================================================
 */

const { Worker } = require("node:worker_threads");
const { execFile, spawn } = require("node:child_process");
const { promisify } = require("node:util");
const os = require("node:os");

// Worker code is inlined with { eval: true } so this lesson is one file.
// In real projects: new Worker(new URL("./worker.js", import.meta.url)) or a path.
const FIB_WORKER = `
  const { parentPort, workerData } = require("node:worker_threads");
  const fib = (n) => (n < 2 ? n : fib(n - 1) + fib(n - 2));   // deliberately slow CPU work
  parentPort.postMessage({ n: workerData.n, result: fib(workerData.n) });
`;

function runFibInWorker(n) {
  return new Promise((resolve, reject) => {
    const worker = new Worker(FIB_WORKER, { eval: true, workerData: { n } });
    worker.once("message", resolve);
    worker.once("error", reject);
    worker.once("exit", (code) => code !== 0 && reject(new Error(`worker exited with ${code}`)));
  });
}

async function main() {
  // ─── 1. CPU WORK ON THE MAIN THREAD BLOCKS EVERYTHING ──────

  const fib = (n) => (n < 2 ? n : fib(n - 1) + fib(n - 2));
  let ticks = 0;
  const ticker = setInterval(() => ticks++, 5);
  fib(32);
  const ticksMain = ticks;
  clearInterval(ticker);
  console.log("event loop ticks during main-thread fib:", ticksMain); // Output: event loop ticks during main-thread fib: 0

  // ─── 2. SAME WORK IN A WORKER — LOOP STAYS RESPONSIVE ──────

  ticks = 0;
  const ticker2 = setInterval(() => ticks++, 5);
  const { result } = await runFibInWorker(32);
  clearInterval(ticker2);
  console.log("fib(32) =", result, "| loop kept ticking:", ticks > 0); // Output: fib(32) = 2178309 | loop kept ticking: true

  // ─── 3. PARALLELISM ACROSS CORES ───────────────────────────

  const cores = os.availableParallelism();
  async function compare(n) {
    const jobs = [n, n, n, n];
    let t = performance.now();
    jobs.forEach((x) => fib(x));
    const serialMs = performance.now() - t;
    t = performance.now();
    await Promise.all(jobs.map(runFibInWorker)); // includes worker START-UP cost (~tens of ms each)
    return { serialMs, parallelMs: performance.now() - t };
  }
  const tiny = await compare(20);   // microseconds of work each
  const heavy = await compare(36);  // ~100ms+ of work each
  console.log("tiny tasks: workers slower (start-up dominates):", tiny.parallelMs > tiny.serialMs);
  // Output: tiny tasks: workers slower (start-up dominates): true
  console.log(`heavy tasks on ${cores > 1 ? "multiple" : "1"} core(s): workers faster:`, heavy.parallelMs < heavy.serialMs);
  // Output: heavy tasks on multiple core(s): workers faster: true
  // Lesson: offload only work that is MUCH bigger than the cost of a worker — and reuse workers (pools).

  // ─── 4. LONG-LIVED WORKER WITH MESSAGE PASSING ─────────────

  const ECHO_WORKER = `
    const { parentPort } = require("node:worker_threads");
    parentPort.on("message", (msg) => {
      if (msg === "exit") return process.exit(0);
      parentPort.postMessage({ upper: msg.text.toUpperCase(), words: msg.text.split(" ").length });
    });
  `;
  const echo = new Worker(ECHO_WORKER, { eval: true });
  const ask = (text) => new Promise((r) => { echo.once("message", r); echo.postMessage({ text }); });
  console.log(await ask("hello from main")); // Output: { upper: 'HELLO FROM MAIN', words: 3 }
  echo.postMessage("exit");

  // ─── 5. ZERO-COPY TRANSFER & SHARED MEMORY ─────────────────

  const SUM_WORKER = `
    const { parentPort, workerData } = require("node:worker_threads");
    const view = new Int32Array(workerData.shared);
    for (let i = 0; i < 1000; i++) Atomics.add(view, 0, 1);  // atomic increments, no race
    parentPort.postMessage("done");
  `;
  const shared = new SharedArrayBuffer(4);
  await Promise.all(
    Array.from({ length: 4 }, () => new Promise((r) => new Worker(SUM_WORKER, { eval: true, workerData: { shared } }).once("message", r)))
  );
  console.log("shared counter:", Atomics.load(new Int32Array(shared), 0)); // Output: shared counter: 4000

  const big = new ArrayBuffer(8 * 1024 * 1024);
  const xfer = new Worker(`require("node:worker_threads").parentPort.once("message", (b) => require("node:worker_threads").parentPort.postMessage(b.byteLength))`, { eval: true });
  const lenInWorker = await new Promise((r) => { xfer.once("message", r); xfer.postMessage(big, [big]); }); // transfer, not copy
  console.log("transferred bytes:", lenInWorker, "| main buffer now detached:", big.byteLength === 0); // Output: transferred bytes: 8388608 | main buffer now detached: true
  await xfer.terminate();

  // ─── 6. CHILD PROCESSES ────────────────────────────────────

  const execFileP = promisify(execFile);
  const { stdout } = await execFileP(process.execPath, ["-e", "console.log(JSON.stringify({ pid: process.pid > 0, argv: process.argv.slice(1) }))", "--", "a b"]);
  console.log(stdout.trim()); // Output: {"pid":true,"argv":["a b"]}

  // spawn streams output — good for long-running commands
  const child = spawn(process.execPath, ["-e", "for (let i = 1; i <= 3; i++) console.log('line ' + i)"]);
  const lines = [];
  child.stdout.on("data", (d) => lines.push(...d.toString().trim().split("\n")));
  const code = await new Promise((r) => child.on("close", r));
  console.log(lines, "exit code", code); // Output: [ 'line 1', 'line 2', 'line 3' ] exit code 0

  // ─── 7. CLUSTER (reference — needs a long-running server) ───

  /*
     const cluster = require("node:cluster");
     if (cluster.isPrimary) {
       for (let i = 0; i < os.availableParallelism(); i++) cluster.fork();
       cluster.on("exit", (worker) => { console.log(`worker ${worker.process.pid} died, restarting`); cluster.fork(); });
     } else {
       http.createServer(app).listen(3000);   // all workers share port 3000
     }

     In containers, prefer ONE process per container and scale with replicas
     (Kubernetes / ECS). PM2:  pm2 start server.js -i max
  */

  // ─── 8. WORKER POOL (reference) ────────────────────────────

  /*
     npm i piscina
     const pool = new Piscina({ filename: path.resolve(__dirname, "resize-worker.js"), maxThreads: 4 });
     app.post("/thumbnail", async (req, res) => res.send(await pool.run({ path: req.file.path })));
  */
}

main();
