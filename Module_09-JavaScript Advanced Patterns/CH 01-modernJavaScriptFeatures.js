/*
 * ============================================================
 *  CH 01 - Modern JavaScript (ES2020 → ES2025) Feature Tour
 * ============================================================
 *
 *  THEORY:
 *  -------
 *  TC39 ships a new ECMAScript edition every June. Features reach
 *  "Stage 4" once they have two shipping implementations, then join the
 *  next edition. This chapter collects the most useful recent additions.
 *
 *  ┌────────┬──────────────────────────────────────────────────────────┐
 *  │ ES2020 │ ?. optional chaining, ?? nullish coalescing, BigInt,     │
 *  │        │ Promise.allSettled, globalThis, dynamic import()         │
 *  │ ES2021 │ ||= &&= ??=, numeric separators 1_000, replaceAll,       │
 *  │        │ Promise.any, WeakRef                                     │
 *  │ ES2022 │ .at(), Object.hasOwn, class fields & #private, static {},│
 *  │        │ top-level await, Error cause, RegExp /d flag             │
 *  │ ES2023 │ findLast/findLastIndex, toSorted/toReversed/toSpliced/   │
 *  │        │ with, hashbang #!, symbols as WeakMap keys               │
 *  │ ES2024 │ Object.groupBy/Map.groupBy, Promise.withResolvers,       │
 *  │        │ Array.fromAsync, String isWellFormed, RegExp /v flag     │
 *  │ ES2025 │ Set methods (union...), Iterator helpers, RegExp.escape, │
 *  │        │ Promise.try, JSON modules / import attributes, Float16   │
 *  └────────┴──────────────────────────────────────────────────────────┘
 *
 *  KEY POINTS:
 *  -----------
 *  - Check support (caniuse.com / node.green) before shipping to old
 *    browsers; transpilers (Babel/SWC/TS) + polyfills (core-js) fill gaps.
 *  - The non-mutating array methods are perfect for React state updates.
 *  - Upcoming (check support): Temporal (dates), `using` declarations
 *    (explicit resource management), decorators.
 * ============================================================
 */

// ─── 1. LOGICAL ASSIGNMENT (ES2021) ──────────────────────────

const opts = { retries: 0, name: "", timeout: null };
opts.retries ||= 3;   // assign if falsy      → 0 is falsy → 3
opts.name ??= "app";  // assign if nullish    → "" is NOT nullish → stays ""
opts.timeout ??= 5000;
opts.debug &&= true;  // assign only if truthy → undefined stays undefined
console.log(opts); // Output: { retries: 3, name: '', timeout: 5000 }

// ─── 2. at() & findLast (ES2022 / ES2023) ────────────────────

const logs = [
  { level: "info", msg: "start" },
  { level: "error", msg: "db down" },
  { level: "info", msg: "retry" },
  { level: "error", msg: "timeout" },
];
console.log(logs.at(-1).msg);                                 // Output: timeout
console.log(logs.findLast((l) => l.level === "error").msg);   // Output: timeout
console.log(logs.findLastIndex((l) => l.level === "info"));   // Output: 2

// ─── 3. CHANGE ARRAY BY COPY (ES2023) ────────────────────────

const scores = [40, 10, 30];
const sorted = scores.toSorted((a, b) => a - b);
const reversed = scores.toReversed();
const replaced = scores.with(1, 99);
const spliced = scores.toSpliced(0, 1, "x", "y");
console.log(scores);                       // Output: [ 40, 10, 30 ] (unchanged)
console.log(sorted, reversed);             // Output: [ 10, 30, 40 ] [ 30, 10, 40 ]
console.log(replaced, spliced);            // Output: [ 40, 99, 30 ] [ 'x', 'y', 10, 30 ]

// ─── 4. GROUPING (ES2024) ────────────────────────────────────

const orders = [
  { id: 1, status: "paid", total: 120 },
  { id: 2, status: "pending", total: 80 },
  { id: 3, status: "paid", total: 50 },
];
const byStatus = Object.groupBy(orders, (o) => o.status);
console.log(byStatus.paid.map((o) => o.id)); // Output: [ 1, 3 ]

const bySize = Map.groupBy(orders, (o) => (o.total >= 100 ? "large" : "small"));
console.log(bySize.get("small").length);     // Output: 2

// ─── 5. Promise.withResolvers (ES2024) ───────────────────────

const { promise, resolve } = Promise.withResolvers();
setTimeout(() => resolve("resolved from outside"), 0);
promise.then((v) => console.log("withResolvers:", v)); // Output (async): withResolvers: resolved from outside

// ─── 6. Array.fromAsync (ES2024) ─────────────────────────────

async function* pages() {
  yield "page-1";
  yield "page-2";
}
Array.fromAsync(pages()).then((all) => console.log("fromAsync:", all)); // Output (async): fromAsync: [ 'page-1', 'page-2' ]

// ─── 7. SET METHODS (ES2025) ─────────────────────────────────

const frontend = new Set(["js", "ts", "css"]);
const backend = new Set(["js", "ts", "sql"]);
console.log([...frontend.intersection(backend)]); // Output: [ 'js', 'ts' ]
console.log([...frontend.difference(backend)]);   // Output: [ 'css' ]
console.log(frontend.isDisjointFrom(new Set(["go"]))); // Output: true

// ─── 8. ITERATOR HELPERS (ES2025) ────────────────────────────

// Lazy pipelines over ANY iterator — no intermediate arrays.
function* naturals() {
  let n = 1;
  while (true) yield n++;
}
const firstEvenSquares = naturals()
  .filter((n) => n % 2 === 0)
  .map((n) => n * n)
  .take(4)
  .toArray();
console.log(firstEvenSquares); // Output: [ 4, 16, 36, 64 ]

const m = new Map([["a", 1], ["b", 2], ["c", 3]]);
console.log(m.values().drop(1).reduce((s, v) => s + v, 0)); // Output: 5
console.log(Iterator.from([1, 2, 3]).some((n) => n > 2));   // Output: true

// ─── 9. RegExp.escape & Promise.try (ES2025) ─────────────────

if (typeof RegExp.escape === "function") {
  console.log(new RegExp(RegExp.escape("1+1=2")).test("1+1=2")); // Output: true
}
if (typeof Promise.try === "function") {
  // Runs fn synchronously, but always gives back a promise (sync throws → rejection)
  Promise.try(() => {
    throw new Error("sync boom");
  }).catch((e) => console.log("Promise.try caught:", e.message)); // Output (async): Promise.try caught: sync boom
}

// ─── 10. ERROR CAUSE & Object.hasOwn (ES2022) ────────────────

const err = new Error("outer", { cause: new Error("inner") });
console.log(err.cause.message);                       // Output: inner
console.log(Object.hasOwn({ x: 1 }, "x"));            // Output: true

// ─── 11. STRING WELL-FORMEDNESS (ES2024) ─────────────────────

console.log("ok".isWellFormed(), "\uD800".isWellFormed()); // Output: true false
console.log("\uD800".toWellFormed() === "\uFFFD");         // Output: true

// ─── 12. EXPLICIT RESOURCE MANAGEMENT (newer runtimes) ───────

/*
   Where supported (recent V8 / TypeScript 5.2+):

   function openFile(path) {
     const handle = fs.openSync(path);
     return { handle, [Symbol.dispose]() { fs.closeSync(handle); } };
   }
   {
     using file = openFile("data.txt");  // auto-disposed at block end
   }                                     // ← file[Symbol.dispose]() runs here
   await using conn = await db.connect(); // async version with Symbol.asyncDispose
*/
console.log(typeof Symbol.dispose); // Output: symbol (in Node 24)
