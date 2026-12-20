/*
 * ============================================================
 *  CH 01 - What is JavaScript? Engines, Runtimes & Environments
 * ============================================================
 *
 *  THEORY:
 *  -------
 *  JavaScript is a high-level, dynamically typed, garbage-collected,
 *  single-threaded language with first-class functions. It is
 *  standardised as ECMAScript (ECMA-262) by TC39 — a new edition
 *  ships every year (ES2015 = ES6, ES2016 ... ES2025).
 *
 *  LANGUAGE vs ENGINE vs RUNTIME:
 *  ------------------------------
 *  ┌───────────────┬──────────────────────────────────────────────┐
 *  │ Language      │ The spec: syntax + semantics (ECMAScript)     │
 *  │ Engine        │ Parses, compiles (JIT) & executes JS          │
 *  │               │ V8 (Chrome/Node/Deno), SpiderMonkey (Firefox),│
 *  │               │ JavaScriptCore (Safari/Bun)                   │
 *  │ Runtime       │ Engine + APIs + event loop                    │
 *  │               │ Browser: DOM, fetch, localStorage, Web APIs   │
 *  │               │ Node.js: fs, http, process, Buffer (libuv)    │
 *  └───────────────┴──────────────────────────────────────────────┘
 *
 *  HOW AN ENGINE RUNS YOUR CODE (V8, simplified):
 *  ----------------------------------------------
 *   source → parser → AST → Ignition (bytecode interpreter)
 *          → hot functions → TurboFan (optimising JIT) → machine code
 *          → if assumptions break (e.g. types change) → "deopt"
 *
 *  KEY POINTS:
 *  -----------
 *  - setTimeout, fetch, console are NOT part of ECMAScript — they are
 *    provided by the host runtime.
 *  - "Single-threaded" means one call stack. Concurrency comes from the
 *    event loop + background work done by the runtime (browser / libuv).
 *  - Write monomorphic code (consistent object shapes & argument types)
 *    and the JIT can optimise it better.
 * ============================================================
 */

// ─── 1. DETECTING THE RUNTIME ────────────────────────────────

const isBrowser = typeof window !== "undefined" && typeof document !== "undefined";
const isNode = typeof process !== "undefined" && !!process.versions?.node;

console.log("Browser?", isBrowser); // Output (in Node): Browser? false
console.log("Node?", isNode);       // Output (in Node): Node? true

// globalThis is the ONE name for the global object everywhere (ES2020)
console.log(typeof globalThis);     // Output: object

// ─── 2. LANGUAGE FEATURES vs HOST APIS ───────────────────────

// Part of ECMAScript (exist in every engine):
console.log(typeof Array, typeof Promise, typeof JSON, typeof Math);
// Output: function function object object

// Provided by the host runtime (may not exist everywhere):
console.log(typeof setTimeout);     // Output: function  (both browser & Node)
console.log(typeof document);       // Output (in Node): undefined
console.log(typeof require);        // Output (CommonJS in Node): function

// ─── 3. ENGINE / VERSION INFO (Node only) ────────────────────

if (isNode) {
  console.log("Node:", process.versions.node); // e.g. Node: 24.13.0
  console.log("V8:", process.versions.v8);     // e.g. V8: 13.6.x
}

// ─── 4. DYNAMIC TYPING ───────────────────────────────────────

let value = 42;          // number
value = "now a string";  // allowed — types belong to values, not variables
value = { kind: "obj" }; // allowed
console.log(typeof value); // Output: object

// ─── 5. FIRST-CLASS FUNCTIONS ────────────────────────────────

// Functions are values: stored, passed, returned.
const greet = (name) => `Hello, ${name}`;
const run = (fn, arg) => fn(arg);
console.log(run(greet, "JS")); // Output: Hello, JS

// ─── 6. SINGLE THREAD + EVENT LOOP (preview) ─────────────────

console.log("A");
setTimeout(() => console.log("C (macrotask)"), 0);
Promise.resolve().then(() => console.log("B (microtask)"));
console.log("A2");
// Output order: A, A2, B (microtask), C (macrotask)

// ─── 7. JIT-FRIENDLY CODE (shapes) ───────────────────────────

// Objects created with the same property order share a hidden "shape".
function makePoint(x, y) {
  return { x, y }; // always x then y → same shape → fast property access
}
const points = [makePoint(1, 2), makePoint(3, 4)];
console.log(points.map((p) => p.x + p.y)); // Output: [ 3, 7 ]

// Anti-pattern: adding properties in different orders creates different
// shapes ({x,y} vs {y,x}) — functions receiving both become "polymorphic".
