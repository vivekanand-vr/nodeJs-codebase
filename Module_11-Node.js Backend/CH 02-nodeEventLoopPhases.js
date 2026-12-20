/*
 * ============================================================
 *  CH 02 - The Node.js Event Loop, Phase by Phase
 * ============================================================
 *
 *  (Module_09 CH 03 compared browser vs Node ordering. This chapter
 *   zooms into Node's PHASES and how to MONITOR loop health.)
 *
 *  THEORY:
 *  -------
 *  Each loop iteration ("tick") walks through phases. Each phase has a
 *  FIFO queue of callbacks; Node runs them until the queue is empty or a
 *  limit is hit, then moves on.
 *
 *  ┌───────────────────┬──────────────────────────────────────────────┐
 *  │ Phase             │ Runs                                         │
 *  ├───────────────────┼──────────────────────────────────────────────┤
 *  │ 1. timers         │ expired setTimeout / setInterval callbacks   │
 *  │ 2. pending        │ deferred system errors (e.g. ECONNREFUSED)   │
 *  │ 3. idle/prepare   │ internal                                     │
 *  │ 4. poll           │ retrieve new I/O events; run I/O callbacks;  │
 *  │                   │ BLOCK here waiting if nothing else is queued │
 *  │ 5. check          │ setImmediate callbacks                       │
 *  │ 6. close          │ 'close' events (socket.destroy())            │
 *  └───────────────────┴──────────────────────────────────────────────┘
 *   Between EVERY callback: process.nextTick queue, then microtasks.
 *
 *  THE LOOP EXITS when there is nothing left: no timers, no handles
 *  (servers, sockets), no pending requests. `timer.unref()` tells Node
 *  "don't keep the process alive just for me".
 *
 *  KEY POINTS:
 *  -----------
 *  - setTimeout(fn, 0) is really ≥ 1ms.
 *  - Inside an I/O callback, setImmediate ALWAYS runs before a 0ms timer.
 *  - Event-loop DELAY (lag) is the #1 health metric for a Node service:
 *    high lag = something is blocking the thread.
 * ============================================================
 */

const fs = require("node:fs");
const net = require("node:net");
const { monitorEventLoopDelay, performance } = require("node:perf_hooks");

const step = (label) => new Promise((r) => setTimeout(r, 30)).then(() => console.log(`\n# ${label}`));

async function main() {
  // ─── 1. PHASES OBSERVED ────────────────────────────────────

  await step("1. phases observed");
  await new Promise((done) => {
    const log = [];
    fs.readFile(__filename, () => {
      log.push("poll: fs.readFile callback");
      setTimeout(() => log.push("timers: setTimeout 0 (next iteration)"), 0);
      setImmediate(() => log.push("check: setImmediate (same iteration)"));
      process.nextTick(() => log.push("nextTick (right after the current callback)"));
    });
    setTimeout(() => {
      log.forEach((l) => console.log(" ", l));
      done();
    }, 30);
  });
  // Output:
  //   poll: fs.readFile callback
  //   nextTick (right after the current callback)
  //   check: setImmediate (same iteration)
  //   timers: setTimeout 0 (next iteration)

  // ─── 2. CLOSE CALLBACKS PHASE ──────────────────────────────

  await step("2. close phase");
  await new Promise((done) => {
    const server = net.createServer().listen(0, () => {
      const socket = net.connect(server.address().port, () => {
        setImmediate(() => console.log("  check phase"));
        socket.on("close", () => {
          console.log("  close phase: socket closed");
          server.close(done);
        });
        socket.destroy();
      });
    });
  });
  // Output: check phase / close phase: socket closed

  // ─── 3. setInterval & DRIFT ────────────────────────────────

  await step("3. intervals");
  await new Promise((done) => {
    let n = 0;
    const start = performance.now();
    const id = setInterval(() => {
      if (++n === 5) {
        clearInterval(id);
        const elapsed = performance.now() - start;
        console.log("  5 ticks of 10ms took >= 50ms:", elapsed >= 49); // Output: ... true
        done();
      }
    }, 10);
  });

  // ─── 4. unref() — DON'T KEEP THE PROCESS ALIVE ─────────────

  await step("4. unref");
  const heartbeat = setInterval(() => {}, 60_000);
  heartbeat.unref(); // without unref, this process would never exit
  console.log("  heartbeat.hasRef():", heartbeat.hasRef()); // Output: heartbeat.hasRef(): false

  // ─── 5. MONITORING EVENT-LOOP DELAY ────────────────────────

  await step("5. event-loop delay histogram");
  const histogram = monitorEventLoopDelay({ resolution: 10 });
  histogram.enable();

  // Simulate a blocking request handler
  await new Promise((r) => setTimeout(r, 50));
  const end = Date.now() + 120;
  while (Date.now() < end) {} // 120ms block
  await new Promise((r) => setTimeout(r, 50));

  histogram.disable();
  const maxMs = histogram.max / 1e6; // nanoseconds → ms
  console.log("  max loop delay >= 100ms:", maxMs >= 100); // Output: max loop delay >= 100ms: true
  // In production: export p50/p99 (histogram.percentile(99)) to your metrics system.

  // ─── 6. ELU — EVENT LOOP UTILIZATION ───────────────────────

  await step("6. event loop utilization");
  const before = performance.eventLoopUtilization();
  const busyUntil = Date.now() + 60;
  while (Date.now() < busyUntil) {}
  await new Promise((r) => setTimeout(r, 60));
  const elu = performance.eventLoopUtilization(before);
  console.log("  utilization between 0 and 1:", elu.utilization > 0 && elu.utilization < 1); // Output: ... true
  // ~1.0 = loop always busy (CPU-bound, scale out / offload); ~0 = idle

  // ─── 7. WHY THE PROCESS EXITS ──────────────────────────────

  await step("7. beforeExit / exit");
  process.once("beforeExit", () => console.log("  beforeExit: loop is empty")); // Output (at the end)
  process.once("exit", (code) => console.log(`  exit with code ${code}`));       // Output (at the end): exit with code 0
}

main();
