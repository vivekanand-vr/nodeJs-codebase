/*
 * ============================================================
 *  CH 12 - WeakRef & FinalizationRegistry
 * ============================================================
 *
 *  Run with GC exposed to see collection happen:
 *     node --expose-gc "CH 12-weakRefAndFinalizationRegistry.js"
 *
 *  THEORY:
 *  -------
 *  WeakRef (ES2021) holds a WEAK reference to an object: it does NOT
 *  keep the object alive. `ref.deref()` returns the object, or
 *  undefined once it has been garbage-collected.
 *
 *  FinalizationRegistry lets you register a callback that MAY run some
 *  time after a registered object is collected.
 *
 *  ┌────────────────────────┬──────────────────────────────────────────┐
 *  │ API                    │ Purpose                                  │
 *  ├────────────────────────┼──────────────────────────────────────────┤
 *  │ new WeakRef(obj)       │ weak handle to obj                       │
 *  │ ref.deref()            │ obj or undefined                         │
 *  │ new FinalizationRegistry(cb) │ cleanup callback after GC          │
 *  │ registry.register(obj, held, token?) │ watch obj                  │
 *  │ registry.unregister(token)           │ stop watching              │
 *  └────────────────────────┴──────────────────────────────────────────┘
 *
 *  ⚠️ USE WITH CARE (spec authors' own warning):
 *   - GC timing is unpredictable; callbacks may run late or NEVER
 *     (e.g. the process exits first).
 *   - Never rely on finalizers for program correctness (closing files,
 *     releasing locks) — use explicit close()/dispose instead.
 *   - Good uses: caches of large, recomputable values; diagnostics.
 *
 *  KEY POINTS:
 *  -----------
 *  - Within one synchronous job, deref() keeps returning the object
 *    (it won't be collected mid-task).
 *  - WeakMap/WeakSet are usually the better, simpler tool. Reach for
 *    WeakRef when you need to iterate entries or have value-side weakness.
 * ============================================================
 */

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const canGC = typeof globalThis.gc === "function";

async function forceGC() {
  if (!canGC) return;
  for (let i = 0; i < 3; i++) {
    globalThis.gc();
    await sleep(10); // let finalizers get a chance to run
  }
}

async function main() {
  // ─── 1. BASIC WeakRef ──────────────────────────────────────

  let heavy = { data: new Array(1_000_000).fill(0) };
  const ref = new WeakRef(heavy);
  console.log(ref.deref() === heavy); // Output: true

  heavy = null; // drop the strong reference
  await forceGC();
  console.log("collected?", canGC ? ref.deref() === undefined : "(run with --expose-gc)");
  // Output (with --expose-gc): collected? true

  // ─── 2. FinalizationRegistry ───────────────────────────────

  const cleanups = [];
  const registry = new FinalizationRegistry((heldValue) => {
    cleanups.push(heldValue); // runs (maybe) after the object is collected
  });

  (() => {
    const tempBuffer = { bytes: new Array(100_000).fill(1) };
    registry.register(tempBuffer, "tempBuffer #1"); // held value must NOT be the object itself
  })();
  await forceGC();
  console.log("finalized:", canGC ? cleanups : "(run with --expose-gc)");
  // Output (with --expose-gc): finalized: [ 'tempBuffer #1' ]

  // unregister with a token (e.g. resource closed explicitly)
  const token = {};
  const watched = {};
  registry.register(watched, "watched", token);
  console.log("unregistered:", registry.unregister(token)); // Output: unregistered: true

  // ─── 3. A WEAK-VALUE CACHE ─────────────────────────────────

  // WeakMap keys are weak; here the VALUES are weak (keys are strings).
  class WeakValueCache {
    #refs = new Map();
    #registry = new FinalizationRegistry((key) => {
      // only delete if the entry still points to a dead ref
      const ref = this.#refs.get(key);
      if (ref && !ref.deref()) this.#refs.delete(key);
    });
    set(key, value) {
      this.#refs.set(key, new WeakRef(value));
      this.#registry.register(value, key);
    }
    get(key) {
      return this.#refs.get(key)?.deref();
    }
    get size() {
      return this.#refs.size;
    }
  }

  const imageCache = new WeakValueCache();
  let thumbnail = { pixels: new Array(500_000).fill(255) };
  imageCache.set("avatar.png", thumbnail);
  console.log("cached:", imageCache.get("avatar.png") === thumbnail); // Output: cached: true

  thumbnail = null; // app no longer needs it → cache must not keep it alive
  await forceGC();
  console.log("after GC:", canGC ? imageCache.get("avatar.png") : "(run with --expose-gc)");
  // Output (with --expose-gc): after GC: undefined

  // ─── 4. DIAGNOSTICS: DETECT LEAKED HANDLES ─────────────────

  const openHandles = new FinalizationRegistry((name) => {
    console.warn(`⚠️ ${name} was garbage-collected without close()`);
  });
  class Connection {
    constructor(name) {
      this.name = name;
      openHandles.register(this, name, this);
    }
    close() {
      openHandles.unregister(this); // closed properly → no warning
    }
  }
  new Connection("db-1").close();
  console.log("db-1 closed properly"); // Output: db-1 closed properly
  // A Connection that is never closed would (eventually) log a warning after GC.

  // ─── 5. WeakRef vs WeakMap — WHICH ONE? ────────────────────

  /*
     Associate extra data WITH an object you don't own   → WeakMap
     Mark objects as seen/processed                      → WeakSet
     Cache that may drop large VALUES under memory load  → WeakRef (+ registry)
     Observer list that shouldn't keep listeners alive   → WeakRef
  */
}

main();
