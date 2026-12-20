/*
 * ============================================================
 *  CH 09 - requestAnimationFrame, Layout Thrashing & Smooth UIs
 * ============================================================
 *
 *  THEORY:
 *  -------
 *  requestAnimationFrame(cb) runs cb right BEFORE the browser's next
 *  paint (≈ every 16.7ms at 60Hz, 8.3ms at 120Hz). It's the right place
 *  for visual updates: it syncs with the display, and it pauses in
 *  background tabs (saving battery).
 *
 *  LAYOUT THRASHING (forced synchronous layout):
 *   Reading a layout property (offsetHeight, getBoundingClientRect,
 *   scrollTop, getComputedStyle...) after WRITING styles forces the
 *   browser to recalculate layout IMMEDIATELY. Doing it in a loop:
 *
 *     ❌ write, read, write, read, write, read  → N layouts per frame
 *     ✅ read, read, read, then write, write    → 1 layout per frame
 *
 *  LAYOUT-TRIGGERING READS (partial list):
 *   offsetTop/Left/Width/Height · clientWidth/Height · scrollTop/Height ·
 *   getBoundingClientRect() · getComputedStyle() · innerText · focus()
 *
 *  KEY POINTS:
 *  -----------
 *  - Batch DOM READS first, then WRITES (or use the fastdom pattern).
 *  - Use rAF for animations, NOT setInterval (drifts, runs when hidden).
 *  - Use the rAF timestamp for frame-rate-independent motion.
 *  - Long tasks (>50ms) block input → split work (scheduler.yield / setTimeout 0).
 * ============================================================
 */

const app = document.getElementById("app");
const raf = window.requestAnimationFrame?.bind(window) ?? ((cb) => setTimeout(() => cb(performance.now()), 16));

// Build 300 boxes to measure
const boxes = Array.from({ length: 300 }, (_, i) => {
  const el = document.createElement("div");
  el.textContent = `box ${i}`;
  el.style.width = "100px";
  return el;
});
app.append(...boxes);

// ─── 1. LAYOUT THRASHING vs BATCHED READS/WRITES ─────────────

function thrash() {
  for (const el of boxes) {
    const w = el.offsetWidth;           // READ (forces layout because of the previous write)
    el.style.width = `${w + 1}px`;      // WRITE (invalidates layout)
  }
}
function batched() {
  const widths = boxes.map((el) => el.offsetWidth); // all READS first → 1 layout
  boxes.forEach((el, i) => (el.style.width = `${widths[i] + 1}px`)); // then all WRITES
}
let t = performance.now();
thrash();
const thrashMs = performance.now() - t;
t = performance.now();
batched();
const batchedMs = performance.now() - t;
console.log(`thrash: ${thrashMs.toFixed(1)}ms | batched: ${batchedMs.toFixed(1)}ms`);
// Output (real browser): thrash is many times slower than batched (e.g. 25ms vs 1ms)

// ─── 2. A FASTDOM-STYLE SCHEDULER ────────────────────────────

const scheduler = (() => {
  let reads = [];
  let writes = [];
  let scheduled = false;
  const flush = () => {
    const r = reads, w = writes;
    reads = [];
    writes = [];
    scheduled = false;
    r.forEach((fn) => fn()); // all measurements
    w.forEach((fn) => fn()); // then all mutations
  };
  const schedule = () => !scheduled && (scheduled = true) && raf(flush);
  return {
    measure: (fn) => (reads.push(fn), schedule()),
    mutate: (fn) => (writes.push(fn), schedule()),
  };
})();

let measured;
scheduler.mutate(() => (boxes[0].style.width = "150px"));
scheduler.measure(() => (measured = boxes[0].style.width));
raf(() => raf(() => console.log("measured before mutate in same frame:", measured))); // Output (browser): measured before mutate in same frame: 101px  ← the READ ran before the queued WRITE

// ─── 3. rAF ANIMATION LOOP (time-based, not frame-based) ─────

const ball = document.createElement("div");
ball.style.cssText = "width:30px;height:30px;border-radius:50%;background:#e6ff00;will-change:transform";
app.prepend(ball);

function animate({ duration, onFrame, onDone }) {
  let start;
  let id;
  const frame = (now) => {
    start ??= now;
    const progress = Math.min((now - start) / duration, 1);
    onFrame(easeInOut(progress));
    if (progress < 1) id = raf(frame);
    else onDone?.();
  };
  id = raf(frame);
  return () => cancelAnimationFrame?.(id); // cancel function
}
const easeInOut = (x) => (x < 0.5 ? 2 * x * x : 1 - (-2 * x + 2) ** 2 / 2);

let framesRendered = 0;
animate({
  duration: 500,
  onFrame: (p) => {
    framesRendered++;
    ball.style.transform = `translateX(${p * 300}px)`; // same distance whether 60Hz or 144Hz
  },
  onDone: () => console.log(`animation done after ${framesRendered} frames, x = ${ball.style.transform}`),
  // Output: animation done after ~30 frames, x = translateX(300px)
});

// ─── 4. THROTTLE SCROLL HANDLERS TO ONE PER FRAME ────────────

function rafThrottle(fn) {
  let queued = false;
  let lastArgs;
  return (...args) => {
    lastArgs = args;
    if (queued) return;
    queued = true;
    raf(() => {
      queued = false;
      fn(...lastArgs);
    });
  };
}
let scrollUpdates = 0;
const onScroll = rafThrottle(() => scrollUpdates++);
for (let i = 0; i < 50; i++) onScroll(); // 50 scroll events in one frame...
raf(() => raf(() => console.log("scroll handler runs per frame:", scrollUpdates))); // Output: scroll handler runs per frame: 1

// ─── 5. BREAKING UP LONG TASKS ───────────────────────────────

async function processInChunks(items, work, chunkMs = 8) {
  let i = 0;
  while (i < items.length) {
    const deadline = performance.now() + chunkMs;
    while (i < items.length && performance.now() < deadline) work(items[i++]);
    // yield to the browser so it can handle input & paint
    await (globalThis.scheduler?.yield?.() ?? new Promise((r) => setTimeout(r, 0)));
  }
}
let processed = 0;
processInChunks(Array.from({ length: 200_000 }, (_, i) => i), () => processed++).then(() =>
  console.log("processed without a long task:", processed) // Output: processed without a long task: 200000
);

// ─── 6. VIRTUALISATION IDEA (render only what's visible) ─────

function visibleRange({ scrollTop, viewportHeight, rowHeight, total, overscan = 5 }) {
  const start = Math.max(0, Math.floor(scrollTop / rowHeight) - overscan);
  const end = Math.min(total, Math.ceil((scrollTop + viewportHeight) / rowHeight) + overscan);
  return { start, end, offsetY: start * rowHeight, rendered: end - start };
}
console.log(visibleRange({ scrollTop: 5000, viewportHeight: 600, rowHeight: 40, total: 100_000 }));
// Output: { start: 120, end: 145, offsetY: 4800, rendered: 25 }  ← 25 DOM rows instead of 100,000
// Libraries: TanStack Virtual, react-window, react-virtuoso.
