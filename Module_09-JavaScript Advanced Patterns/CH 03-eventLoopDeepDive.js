/*
 * ============================================================
 *  CH 03 - Event Loop Deep Dive: Browser vs Node.js
 * ============================================================
 *
 *  THEORY:
 *  -------
 *  The event loop decides WHAT runs NEXT once the call stack is empty.
 *
 *  QUEUES BY PRIORITY (Node.js):
 *  ┌─────┬────────────────────────────────┬──────────────────────────────┐
 *  │  1  │ Synchronous code (call stack)  │ runs to completion           │
 *  │  2  │ process.nextTick queue         │ drained FULLY (Node only)    │
 *  │  3  │ Microtask queue                │ Promise reactions,           │
 *  │     │                                │ queueMicrotask, await resumes│
 *  │  4  │ Macrotask (event loop phases)  │ timers, I/O, setImmediate    │
 *  └─────┴────────────────────────────────┴──────────────────────────────┘
 *  After EACH macrotask callback, Node drains nextTick + microtasks again.
 *
 *  NODE EVENT LOOP PHASES (libuv):
 *     ┌───────────────────────┐
 *  ┌─►│ timers                │  setTimeout / setInterval callbacks
 *  │  ├───────────────────────┤
 *  │  │ pending callbacks     │  some deferred system I/O callbacks
 *  │  ├───────────────────────┤
 *  │  │ idle, prepare         │  internal
 *  │  ├───────────────────────┤
 *  │  │ poll                  │  wait for / run I/O callbacks (fs, net)
 *  │  ├───────────────────────┤
 *  │  │ check                 │  setImmediate callbacks
 *  │  ├───────────────────────┤
 *  └──┤ close callbacks       │  socket.on("close")
 *     └───────────────────────┘
 *
 *  BROWSER LOOP (one iteration):
 *   1 task (script, click, setTimeout) → ALL microtasks →
 *   maybe RENDER (requestAnimationFrame → style → layout → paint) → repeat
 *
 *  KEY POINTS:
 *  -----------
 *  - setTimeout(fn, 0) vs setImmediate: order is NON-deterministic in
 *    the main module, but inside an I/O callback setImmediate ALWAYS wins.
 *  - Recursive microtasks / nextTicks can STARVE the event loop (I/O and
 *    rendering never get a turn).
 *  - `await x` = "pause here; resume in a microtask".
 *  - nextTick runs before promises only when scheduled from synchronous
 *    (non-microtask) code; inside a microtask, promises drain first.
 *  - Long synchronous work blocks EVERYTHING (requests, clicks, paints).
 * ============================================================
 */

const fs = require("node:fs");
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function main() {
  // ─── 1. THE CLASSIC ORDER PUZZLE ───────────────────────────

  await new Promise((done) => {
    const out = [];
    out.push("1 sync");
    setTimeout(() => out.push("6 timeout"), 0);
    setImmediate(() => out.push("7 immediate"));
    setTimeout(() => {
      console.log(out.join(" | "));
      done();
    }, 20);
    Promise.resolve().then(() => out.push("4 promise"));
    queueMicrotask(() => out.push("5 microtask"));
    process.nextTick(() => out.push("3 nextTick"));
    out.push("2 sync");
  });
  // Output: 1 sync | 2 sync | 3 nextTick | 4 promise | 5 microtask | 6 timeout | 7 immediate
  // (timeout vs immediate can swap in the main module — see §3)

  // ─── 2. MICROTASKS RUN BETWEEN MACROTASKS ──────────────────

  await new Promise((done) => {
    const out = [];
    setTimeout(() => {
      out.push("T1");
      Promise.resolve().then(() => out.push("T1-micro"));
    }, 0);
    setTimeout(() => {
      out.push("T2");
      console.log(out.join(" → "));
      done();
    }, 0);
  });
  // Output: T1 → T1-micro → T2

  // ─── 3. setImmediate vs setTimeout INSIDE I/O ──────────────

  await new Promise((done) => {
    fs.readFile(__filename, () => {
      const out = [];
      setTimeout(() => {
        out.push("timeout");
        console.log("inside I/O:", out.join(" then "));
        done();
      }, 0);
      setImmediate(() => out.push("immediate"));
    });
  });
  // Output: inside I/O: immediate then timeout  (always — check phase comes right after poll)

  // ─── 4. nextTick vs PROMISES — IT DEPENDS WHERE YOU ARE ────

  await new Promise((done) => {
    const out = [];
    Promise.resolve().then(() => out.push("promise"));
    process.nextTick(() => out.push("tick"));
    setTimeout(() => {
      console.log(out.join(", "));
      done();
    }, 0);
  });
  // Output: promise, tick   ← surprise!
  // This code runs INSIDE a microtask (main() resumed after an await). Node
  // only processes the nextTick queue after the CURRENT microtask queue is
  // drained. From plain synchronous CommonJS code (like §1) you get
  // "tick, promise". In ES modules, top-level code itself runs as a
  // microtask, so "promise, tick" is what you will usually see there.

  // ─── 5. ASYNC/AWAIT ORDERING ───────────────────────────────

  await new Promise((done) => {
    const out = [];
    async function a() {
      out.push("a start");
      await null;               // pause — resume as a microtask
      out.push("a end");
    }
    out.push("script start");
    a();
    Promise.resolve().then(() => out.push("then"));
    out.push("script end");
    setTimeout(() => {
      console.log(out.join(" | "));
      done();
    }, 0);
  });
  // Output: script start | a start | script end | a end | then

  // ─── 6. NESTED MICROTASKS ARE STILL "THIS TURN" ────────────

  await new Promise((done) => {
    const out = [];
    setTimeout(() => {
      console.log(out.join(" "));
      done();
    }, 0);
    Promise.resolve()
      .then(() => {
        out.push("m1");
        Promise.resolve().then(() => out.push("m1-nested"));
      })
      .then(() => out.push("m2"));
  });
  // Output: m1 m1-nested m2

  // ─── 7. STARVATION DEMO (bounded!) ─────────────────────────

  await new Promise((done) => {
    let ticks = 0;
    let timerRan = false;
    setTimeout(() => (timerRan = true), 0);
    function spin() {
      if (++ticks < 10_000) return queueMicrotask(spin); // timer can't run until this stops
      console.log("timer ran during spin?", timerRan); // Output: timer ran during spin? false
      done();
    }
    spin();
  });

  // ─── 8. BLOCKING THE LOOP ──────────────────────────────────

  const start = Date.now();
  setTimeout(() => {
    const late = Date.now() - start;
    console.log("0ms timer actually fired after >= 100ms:", late >= 100); // Output: ... true
  }, 0);
  const end = Date.now() + 100;
  while (Date.now() < end) {} // 100ms of synchronous CPU work blocks the timer
  await wait(5);

  // ─── 9. YIELDING TO THE LOOP — CHUNKING HEAVY WORK ─────────

  async function sumInChunks(n, chunk = 100_000) {
    let total = 0;
    for (let i = 0; i < n; i++) {
      total += i;
      if (i % chunk === 0) await new Promise((r) => setImmediate(r)); // let I/O breathe
    }
    return total;
  }
  console.log(await sumInChunks(1_000_000)); // Output: 499999500000

  // ─── 10. BROWSER-ONLY APIs (reference) ─────────────────────

  /*
     requestAnimationFrame(cb) → runs before the next paint (~16.7ms @60Hz)
     requestIdleCallback(cb)   → runs when the browser is idle
     MutationObserver          → microtask
     postMessage / MessageChannel → macrotask (used by React's scheduler)

     console.log("A");
     setTimeout(() => console.log("timeout"));
     requestAnimationFrame(() => console.log("rAF"));
     Promise.resolve().then(() => console.log("micro"));
     // A, micro, then rAF / timeout in either order (depends on frame timing)
  */
}

main();
