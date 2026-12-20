/*
 * ============================================================
 *  CH 08 - Functional Programming Essentials
 * ============================================================
 *
 *  THEORY:
 *  -------
 *  Functional programming (FP) builds programs by COMPOSING small,
 *  PURE functions over IMMUTABLE data.
 *
 *  CORE IDEAS:
 *  ┌──────────────────────┬─────────────────────────────────────────────┐
 *  │ Pure function        │ same input → same output, no side effects   │
 *  │ Immutability         │ never modify data; return new copies        │
 *  │ First-class fns      │ functions are values (pass/return/store)    │
 *  │ Higher-order fns     │ take or return functions (map, filter...)   │
 *  │ Composition          │ build big functions from small ones         │
 *  │ Currying             │ f(a, b, c) → f(a)(b)(c)                     │
 *  │ Partial application  │ fix some args now, rest later               │
 *  │ Declarative style    │ say WHAT, not HOW (map vs for-loop)         │
 *  │ Referential transp.  │ a call can be replaced by its result        │
 *  └──────────────────────┴─────────────────────────────────────────────┘
 *
 *  WHY IT MATTERS:
 *   - Pure functions are trivial to test, cache (memoise) and parallelise.
 *   - React components & reducers are expected to be pure.
 *   - Redux reducers: (state, action) => newState, never mutate.
 *
 *  KEY POINTS:
 *  -----------
 *  - Side effects (I/O, logging, DB, Date.now, Math.random) are
 *    unavoidable — push them to the EDGES of your program.
 *  - compose(f, g)(x) = f(g(x))  (right → left)
 *    pipe(f, g)(x)    = g(f(x))  (left → right, easier to read)
 * ============================================================
 */

// ─── 1. PURE vs IMPURE ───────────────────────────────────────

let taxRate = 0.18;
const impureTotal = (price) => price + price * taxRate; // depends on outer mutable state
const pureTotal = (price, rate) => price + price * rate; // everything comes in via args

console.log(pureTotal(100, 0.18)); // Output: 118
taxRate = 0.28;
console.log(impureTotal(100));     // Output: 128 (same input, different output!)

// Impure: mutates its argument
const addItemImpure = (cart, item) => {
  cart.push(item);
  return cart;
};
// Pure: returns a new array
const addItemPure = (cart, item) => [...cart, item];

const cart = ["pen"];
const newCart = addItemPure(cart, "book");
console.log(cart, newCart); // Output: [ 'pen' ] [ 'pen', 'book' ]

// ─── 2. DECLARATIVE vs IMPERATIVE ────────────────────────────

const orders = [
  { id: 1, total: 250, status: "paid" },
  { id: 2, total: 90, status: "refunded" },
  { id: 3, total: 400, status: "paid" },
];

// Imperative: HOW
let revenueImp = 0;
for (let i = 0; i < orders.length; i++) {
  if (orders[i].status === "paid") revenueImp += orders[i].total;
}
// Declarative: WHAT
const revenue = orders
  .filter((o) => o.status === "paid")
  .map((o) => o.total)
  .reduce((sum, t) => sum + t, 0);
console.log(revenueImp, revenue); // Output: 650 650

// ─── 3. COMPOSE & PIPE ───────────────────────────────────────

const compose = (...fns) => (x) => fns.reduceRight((acc, fn) => fn(acc), x);
const pipe = (...fns) => (x) => fns.reduce((acc, fn) => fn(acc), x);

const trim = (s) => s.trim();
const lower = (s) => s.toLowerCase();
const slugify = (s) => s.replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");

const toSlug = pipe(trim, lower, slugify);
console.log(toSlug("  Hello World! JS Rocks  ")); // Output: hello-world-js-rocks
console.log(compose(slugify, lower, trim)("  A B ")); // Output: a-b

// ─── 4. CURRYING ─────────────────────────────────────────────

const curry = (fn) =>
  function curried(...args) {
    return args.length >= fn.length ? fn.apply(this, args) : (...more) => curried.apply(this, [...args, ...more]);
  };

const discount = curry((percent, minTotal, order) =>
  order.total >= minTotal ? { ...order, total: order.total * (1 - percent / 100) } : order
);
const tenOffAbove200 = discount(10)(200); // reusable, specialised function
console.log(orders.map(tenOffAbove200).map((o) => o.total)); // Output: [ 225, 90, 360 ]
console.log(discount(50, 0, { total: 10 }).total);            // Output: 5 (all at once works too)

// ─── 5. PARTIAL APPLICATION ──────────────────────────────────

const partial = (fn, ...preset) => (...later) => fn(...preset, ...later);
const log = (level, scope, msg) => `[${level}] ${scope}: ${msg}`;
const dbError = partial(log, "ERROR", "db");
console.log(dbError("connection lost")); // Output: [ERROR] db: connection lost

// ─── 6. POINT-FREE STYLE ─────────────────────────────────────

const prop = (key) => (obj) => obj[key];
const isPaid = (o) => o.status === "paid";
console.log(orders.filter(isPaid).map(prop("id"))); // Output: [ 1, 3 ]

// ─── 7. IMMUTABLE UPDATES IN DEPTH ───────────────────────────

const state = { todos: [{ id: 1, done: false, text: "Learn FP" }], filter: "all" };

const toggleTodo = (s, id) => ({
  ...s,
  todos: s.todos.map((t) => (t.id === id ? { ...t, done: !t.done } : t)),
});
const next = toggleTodo(state, 1);
console.log(state.todos[0].done, next.todos[0].done); // Output: false true
console.log(state === next, state.filter === next.filter); // Output: false true

// ─── 8. REDUCER PATTERN (Redux / useReducer) ─────────────────

function counterReducer(state = { count: 0 }, action) {
  switch (action.type) {
    case "inc": return { ...state, count: state.count + (action.by ?? 1) };
    case "reset": return { ...state, count: 0 };
    default: return state;
  }
}
const actions = [{ type: "inc" }, { type: "inc", by: 5 }, { type: "noop" }];
console.log(actions.reduce(counterReducer, undefined)); // Output: { count: 6 }

// ─── 9. MEMOISATION (pure functions only!) ───────────────────

const memoize = (fn) => {
  const cache = new Map();
  return (...args) => {
    const key = JSON.stringify(args);
    if (!cache.has(key)) cache.set(key, fn(...args));
    return cache.get(key);
  };
};
let computeCount = 0;
const slowSquare = memoize((n) => {
  computeCount++;
  return n * n;
});
slowSquare(9);
slowSquare(9);
console.log(slowSquare(9), "computed", computeCount, "time(s)"); // Output: 81 computed 1 time(s)

// ─── 10. FUNCTORS-LITE: SAFE CHAINING (Maybe) ────────────────

const Maybe = (value) => ({
  map: (fn) => (value == null ? Maybe(null) : Maybe(fn(value))),
  getOrElse: (fallback) => (value == null ? fallback : value),
});
const config = { db: { primary: { host: "10.0.0.1" } } };
const host = Maybe(config)
  .map((c) => c.db)
  .map((db) => db.replica)   // missing → stays empty, no TypeError
  .map((r) => r.host)
  .getOrElse("localhost");
console.log(host); // Output: localhost

// ─── 11. Result TYPE INSTEAD OF THROWING ─────────────────────

const Ok = (value) => ({ ok: true, value });
const Err = (error) => ({ ok: false, error });
const parsePort = (s) => {
  const n = Number(s);
  return Number.isInteger(n) && n > 0 && n < 65536 ? Ok(n) : Err(`invalid port "${s}"`);
};
console.log(["8080", "99999", "abc"].map(parsePort));
// Output: [ { ok: true, value: 8080 }, { ok: false, error: 'invalid port "99999"' }, { ok: false, error: 'invalid port "abc"' } ]
