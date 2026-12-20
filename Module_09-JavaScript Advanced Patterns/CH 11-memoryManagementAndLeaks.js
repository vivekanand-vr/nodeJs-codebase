/*
 * ============================================================
 *  CH 11 - Memory Management, Garbage Collection & Leaks
 * ============================================================
 *
 *  THEORY:
 *  -------
 *  JS manages memory automatically:
 *   1. ALLOCATE when you create values (objects, arrays, closures, strings)
 *   2. USE them
 *   3. RELEASE — the Garbage Collector (GC) frees memory that is no
 *      longer REACHABLE.
 *
 *  STACK vs HEAP:
 *   - Stack: call frames, primitives/references in local variables
 *   - Heap:  objects, arrays, functions, closures' captured scopes
 *
 *  REACHABILITY (mark-and-sweep):
 *   Start from ROOTS (global object, current call stack, active closures,
 *   pending timers/listeners) → MARK everything reachable → SWEEP the rest.
 *   Cycles are fine: two objects pointing at each other but unreachable
 *   from a root are collected (unlike reference counting).
 *
 *  V8 GENERATIONAL GC:
 *   Young generation ("scavenge") — most objects die young, collected fast
 *   Old generation (mark-sweep-compact) — long-lived survivors
 *
 *  COMMON LEAKS:
 *  ┌───────────────────────────────┬──────────────────────────────────────┐
 *  │ Leak                          │ Fix                                  │
 *  ├───────────────────────────────┼──────────────────────────────────────┤
 *  │ Unbounded caches / Maps       │ LRU / TTL limits, WeakMap            │
 *  │ Forgotten timers/intervals    │ clearInterval / AbortSignal          │
 *  │ Listeners never removed       │ removeEventListener / off / once     │
 *  │ Closures capturing big data   │ capture only what you need           │
 *  │ Accidental globals            │ strict mode, let/const               │
 *  │ Detached DOM nodes            │ drop references after removal        │
 *  │ Growing arrays (logs, queues) │ cap size, ring buffers               │
 *  │ Unresolved promises holding   │ timeouts, cancellation               │
 *  │ large state                   │                                      │
 *  └───────────────────────────────┴──────────────────────────────────────┘
 *
 *  DIAGNOSING (Node): process.memoryUsage(), --inspect + Chrome DevTools
 *  heap snapshots, --max-old-space-size, clinic.js; (Browser): DevTools
 *  Memory tab → heap snapshot → look for "Detached" nodes.
 * ============================================================
 */

const { EventEmitter } = require("node:events");
const mb = (bytes) => `${(bytes / 1024 / 1024).toFixed(1)} MB`;

// ─── 1. MEASURING MEMORY ─────────────────────────────────────

const before = process.memoryUsage().heapUsed;
let big = Array.from({ length: 1_000_000 }, (_, i) => ({ i }));
const during = process.memoryUsage().heapUsed;
console.log("allocated more than 20 MB:", during - before > 20 * 1024 * 1024); // Output: allocated more than 20 MB: true
big = null; // drop the only reference → eligible for GC
console.log("heap now ~", typeof mb(process.memoryUsage().heapUsed)); // Output: heap now ~ string

// ─── 2. REACHABILITY & CYCLES ────────────────────────────────

function makeCycle() {
  const a = {};
  const b = { a };
  a.b = b;            // a ↔ b cycle
  return "done";      // a and b become unreachable → both collected
}
console.log(makeCycle()); // Output: done

// ─── 3. LEAK: UNBOUNDED CACHE ────────────────────────────────

const leakyCache = new Map();
function getUserLeaky(id) {
  if (!leakyCache.has(id)) leakyCache.set(id, { id, profile: "x".repeat(1000) });
  return leakyCache.get(id); // grows forever with unique ids
}
for (let i = 0; i < 1000; i++) getUserLeaky(i);
console.log("leaky cache size:", leakyCache.size); // Output: leaky cache size: 1000

// Fix: bounded cache with TTL + max size
class BoundedCache {
  #map = new Map();
  constructor({ max = 100, ttlMs = 60_000 } = {}) {
    Object.assign(this, { max, ttlMs });
  }
  get(key) {
    const hit = this.#map.get(key);
    if (!hit) return undefined;
    if (Date.now() > hit.expires) {
      this.#map.delete(key);
      return undefined;
    }
    return hit.value;
  }
  set(key, value) {
    this.#map.delete(key);
    this.#map.set(key, { value, expires: Date.now() + this.ttlMs });
    if (this.#map.size > this.max) this.#map.delete(this.#map.keys().next().value);
  }
  get size() {
    return this.#map.size;
  }
}
const safeCache = new BoundedCache({ max: 100 });
for (let i = 0; i < 1000; i++) safeCache.set(i, { i });
console.log("bounded cache size:", safeCache.size); // Output: bounded cache size: 100

// ─── 4. LEAK: FORGOTTEN INTERVALS ────────────────────────────

function startPolling() {
  const hugeState = new Array(10_000).fill("data");
  // The interval keeps `hugeState` alive for as long as it runs
  const id = setInterval(() => hugeState.length, 1000);
  return () => clearInterval(id); // ALWAYS return a way to stop it
}
const stopPolling = startPolling();
stopPolling(); // without this, the process would never exit & memory never freed
console.log("interval cleared"); // Output: interval cleared

// ─── 5. LEAK: LISTENERS NEVER REMOVED ────────────────────────

const bus = new EventEmitter();
function handleRequestLeaky() {
  bus.on("config-changed", () => {}); // a new listener per request!
}
for (let i = 0; i < 5; i++) handleRequestLeaky();
console.log("listeners:", bus.listenerCount("config-changed")); // Output: listeners: 5
// Node warns at > 10: "MaxListenersExceededWarning: Possible EventEmitter memory leak detected"
bus.removeAllListeners("config-changed");

// Fix: remove listeners when done (off), or use once()
// (DOM EventTarget also supports addEventListener(type, fn, { signal }) for bulk removal)
const listener = () => {};
bus.on("config-changed", listener);
bus.off("config-changed", listener);
bus.once("ready", () => {}); // auto-removed after first emit
bus.emit("ready");
console.log("after cleanup:", bus.listenerCount("config-changed"), bus.listenerCount("ready")); // Output: after cleanup: 0 0

// ─── 6. LEAK: CLOSURES CAPTURING TOO MUCH ────────────────────

function createHandlerLeaky() {
  const bigData = new Array(100_000).fill("🐘");
  const summary = bigData.length;
  return () => `${summary} items, first=${bigData[0]}`; // captures bigData!
}
function createHandlerLean() {
  const bigData = new Array(100_000).fill("🐘");
  const summary = bigData.length;
  const first = bigData[0];
  return () => `${summary} items, first=${first}`;   // bigData can be collected
}
console.log(createHandlerLean()()); // Output: 100000 items, first=🐘

// ─── 7. LEAK: ACCIDENTAL GLOBALS ─────────────────────────────

function sloppy() {
  leakedGlobal = new Array(1000); // no let/const → property on globalThis
}
sloppy();
console.log("leaked to global:", "leakedGlobal" in globalThis); // Output: leaked to global: true
delete globalThis.leakedGlobal;

// ─── 8. WeakMap AVOIDS LEAKS FOR PER-OBJECT DATA ─────────────

const metadata = new WeakMap();
let request = { url: "/api" };
metadata.set(request, { startedAt: Date.now() });
request = null; // the WeakMap entry no longer keeps the request alive

// ─── 9. RING BUFFER INSTEAD OF EVER-GROWING LOGS ─────────────

class RingBuffer {
  #items;
  #start = 0;
  #size = 0;
  constructor(capacity) {
    this.#items = new Array(capacity);
  }
  push(item) {
    const idx = (this.#start + this.#size) % this.#items.length;
    this.#items[idx] = item;
    if (this.#size < this.#items.length) this.#size++;
    else this.#start = (this.#start + 1) % this.#items.length; // overwrite oldest
  }
  toArray() {
    return Array.from({ length: this.#size }, (_, i) => this.#items[(this.#start + i) % this.#items.length]);
  }
}
const recentLogs = new RingBuffer(3);
["a", "b", "c", "d", "e"].forEach((l) => recentLogs.push(l));
console.log(recentLogs.toArray()); // Output: [ 'c', 'd', 'e' ]

// ─── 10. BROWSER: DETACHED DOM (reference) ───────────────────

/*
   let cachedButton = document.querySelector("#buy");
   cachedButton.remove();            // removed from the page...
   // ...but `cachedButton` still references it → "Detached HTMLButtonElement"
   cachedButton = null;              // ✔ release it

   // React: always clean up in useEffect
   useEffect(() => {
     const id = setInterval(tick, 1000);
     window.addEventListener("resize", onResize);
     return () => { clearInterval(id); window.removeEventListener("resize", onResize); };
   }, []);
*/
