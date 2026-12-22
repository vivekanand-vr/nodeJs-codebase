/** 🏆 Boss challenges: one larger task per module of Tracks 1–3 with new lessons. */
import type { Challenge } from "../../src/lib/content/challenge-types.ts";
import { c, js, src, t } from "./define.ts";

export const bossByModule: Record<string, Challenge> = {
  "getting-started": c(
    "boss",
    "scheduler",
    "The scheduler",
    'Write `run(tasks)` where each task is `{ type, run }` with type `"sync"`, `"micro"` or `"macro"`. Schedule each accordingly (run now, `queueMicrotask`, `setTimeout`) and resolve with the array of return values **in the order they actually ran**.',
    js`function run(tasks) {
  // your code
}`,
    [
      [
        "orders by queue",
        'const t = (type, v) => ({ type, run: () => v }); assert.deepEqual(await run([t("macro", 1), t("micro", 2), t("sync", 3), t("micro", 4), t("sync", 5)]), [3, 5, 2, 4, 1])',
      ],
      ["empty", "assert.deepEqual(await run([]), [])"],
    ],
    ["Resolve from one last timer, scheduled after all the others."],
    js`function run(tasks) {
  const out = [];
  return new Promise((resolve) => {
    for (const task of tasks) {
      const go = () => out.push(task.run());
      if (task.type === "sync") go();
      else if (task.type === "micro") queueMicrotask(go);
      else setTimeout(go, 0);
    }
    setTimeout(() => resolve(out), 0);
  });
}`,
  ),
  "values-and-types": c(
    "boss",
    "expense-report",
    "Expense report",
    'Write `report(lines)` for lines like `"  coffee : 3.50 "`. Return `{ total, biggest, items }`: `total` as a string with two decimals, `biggest` the capitalized name of the largest expense, and `items` the number of valid lines. Skip lines without a positive number. Sum in **cents** to avoid float drift.',
    js`function report(lines) {
  // your code
}`,
    [
      [
        "totals",
        'assert.deepEqual(report(["  coffee : 0.10 ", "tea:0.20"]), { total: "0.30", biggest: "Tea", items: 2 })',
      ],
      [
        "skips junk",
        'assert.deepEqual(report(["x", "a: -1", "b: abc", "LUNCH: 12"]), { total: "12.00", biggest: "Lunch", items: 1 })',
      ],
      ["empty", 'assert.deepEqual(report([]), { total: "0.00", biggest: null, items: 0 })'],
    ],
    ["Split on `:`, trim, then `Number` and check `> 0`.", "`Math.round(value * 100)` gives cents."],
    js`function report(lines) {
  let cents = 0;
  let items = 0;
  let max = 0;
  let biggest = null;
  for (const line of lines) {
    const [name, raw] = line.split(":").map((s) => s.trim());
    const value = Math.round(Number(raw) * 100);
    if (!name || !(value > 0)) continue;
    cents += value;
    items++;
    if (value > max) {
      max = value;
      biggest = name.charAt(0).toUpperCase() + name.slice(1).toLowerCase();
    }
  }
  return { total: (cents / 100).toFixed(2), biggest, items };
}`,
  ),
  "data-structures-1": c(
    "boss",
    "library",
    "Library index",
    "Write `index(books)` for `{ title, author, year, tags }`. Return `{ byAuthor, tags, oldest }`: `byAuthor` maps author to titles sorted A–Z, `tags` is the unique tags sorted, `oldest` is the oldest title (or `null`). Don't change the input.",
    js`function index(books) {
  // your code
}`,
    [
      [
        "builds the index",
        'const b = [{ title: "B", author: "x", year: 2001, tags: ["js"] }, { title: "A", author: "x", year: 1999, tags: ["db", "js"] }, { title: "C", author: "y", year: 2010, tags: [] }]; const copy = JSON.stringify(b); assert.deepEqual(index(b), { byAuthor: { x: ["A", "B"], y: ["C"] }, tags: ["db", "js"], oldest: "A" }); assert.equal(JSON.stringify(b), copy)',
      ],
      ["empty", "assert.deepEqual(index([]), { byAuthor: {}, tags: [], oldest: null })"],
    ],
    ["Group with `??=`, then sort each list.", "`toSorted` avoids mutating."],
    js`function index(books) {
  const byAuthor = {};
  for (const { author, title } of books) (byAuthor[author] ??= []).push(title);
  for (const titles of Object.values(byAuthor)) titles.sort();
  const tags = [...new Set(books.flatMap((b) => b.tags))].sort();
  const oldest = books.toSorted((a, b) => a.year - b.year)[0]?.title ?? null;
  return { byAuthor, tags, oldest };
}`,
  ),
  "errors-json-dates-regex": c(
    "boss",
    "log-parser",
    "Log parser",
    'Write `parseLogs(text)` for lines like `2024-03-09T10:00:00Z ERROR [api] {"code":500}`. Return `{ entries, errors }`: each entry is `{ at: Date, level, service, data }`; `errors` lists the 1-based numbers of lines that don\'t match or have bad JSON. Ignore blank lines.',
    js`function parseLogs(text) {
  // your code
}`,
    [
      [
        "parses entries",
        js`const r = parseLogs('2024-03-09T10:00:00Z ERROR [api] {"code":500}\n\n2024-03-09T10:00:01Z INFO [db] {}'); assert.equal(r.entries.length, 2); assert.equal(r.entries[0].service, "api"); assert.equal(r.entries[0].data.code, 500); assert.ok(r.entries[0].at instanceof Date); assert.deepEqual(r.errors, [])`,
      ],
      [
        "reports bad lines",
        js`const r = parseLogs('nope\n2024-03-09T10:00:00Z WARN [a] {bad}\n2024-99-99T10:00:00Z INFO [a] {}'); assert.deepEqual(r.errors, [1, 2, 3]); assert.equal(r.entries.length, 0)`,
      ],
    ],
    ["One anchored regex with named groups.", "`Number.isNaN(date.getTime())` catches impossible dates."],
    js`function parseLogs(text) {
  const shape = /^(?<at>\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ) (?<level>[A-Z]+) \[(?<service>\w+)\] (?<data>.*)$/;
  const entries = [];
  const errors = [];
  text.split("\n").forEach((line, i) => {
    if (!line.trim()) return;
    try {
      const { at, level, service, data } = line.match(shape).groups;
      const date = new Date(at);
      if (Number.isNaN(date.getTime())) throw new Error("bad date");
      entries.push({ at: date, level, service, data: JSON.parse(data) });
    } catch {
      errors.push(i + 1);
    }
  });
  return { entries, errors };
}`,
  ),
  "this-and-context": c(
    "boss",
    "method-binder",
    "autobind",
    "Write `autobind(instance)` that binds every method from its class chain (not `constructor`, not `Object.prototype`, not getters) so they work when detached. Return the instance.",
    js`function autobind(instance) {
  return instance;
}`,
    [
      [
        "own class methods",
        "class A { n = 1; get() { return this.n; } } const { get } = autobind(new A()); assert.equal(get(), 1)",
      ],
      [
        "inherited methods",
        'class A { hi() { return this.x; } } class B extends A { x = "b"; } const { hi } = autobind(new B()); assert.equal(hi(), "b")',
      ],
      [
        "subclass overrides win",
        'class A { w() { return "a"; } } class B extends A { w() { return "b"; } } const { w } = autobind(new B()); assert.equal(w(), "b")',
      ],
      [
        "getters are not run",
        "let n = 0; class A { get g() { n++; return 1; } } autobind(new A()); assert.equal(n, 0)",
      ],
    ],
    ["Walk the prototypes with `Object.getPrototypeOf`.", "Read descriptors instead of properties."],
    js`function autobind(instance) {
  const done = new Set(["constructor"]);
  for (let p = Object.getPrototypeOf(instance); p && p !== Object.prototype; p = Object.getPrototypeOf(p)) {
    for (const key of Reflect.ownKeys(p)) {
      if (done.has(key)) continue;
      done.add(key);
      const { value } = Object.getOwnPropertyDescriptor(p, key);
      if (typeof value === "function") instance[key] = value.bind(instance);
    }
  }
  return instance;
}`,
  ),
  "objects-and-prototypes": c(
    "boss",
    "mini-classes",
    "Classes without class",
    "Write `createClass({ init, methods, extends: Parent })` returning a constructor used with `new`. Methods live on the prototype, inheritance works with `instanceof`, a child `init` can call `this.base(...args)` to run the parent's `init`.",
    js`function createClass({ init, methods, extends: Parent }) {
  // your code
}`,
    [
      [
        "constructs",
        'const A = createClass({ init(n) { this.n = n; }, methods: { get() { return this.n; } } }); assert.equal(new A(2).get(), 2); assert.ok(Object.hasOwn(A.prototype, "get"))',
      ],
      [
        "inherits",
        "const A = createClass({ init(n) { this.n = n; }, methods: { get() { return this.n; } } }); const B = createClass({ extends: A, init(n) { this.base(n * 2); this.b = true; } }); const b = new B(3); assert.equal(b.get(), 6); assert.ok(b instanceof A); assert.ok(b instanceof B)",
      ],
      [
        "three levels",
        'const A = createClass({ init() { this.log = ["a"]; } }); const B = createClass({ extends: A, init() { this.base(); this.log.push("b"); } }); const C = createClass({ extends: B, init() { this.base(); this.log.push("c"); } }); assert.deepEqual(new C().log, ["a", "b", "c"])',
      ],
    ],
    [
      "Chain the prototypes with `Object.create(Parent.prototype)`.",
      "Keep each level's init separate, and set `this.base` for the duration of that init.",
    ],
    js`function createClass({ init, methods, extends: Parent }) {
  function initialise(self, args) {
    const previous = self.base;
    self.base = Parent ? (...a) => Parent.initialise(self, a) : undefined;
    init?.apply(self, args);
    self.base = previous;
  }
  function Ctor(...args) {
    initialise(this, args);
  }
  if (Parent) Ctor.prototype = Object.create(Parent.prototype, { constructor: { value: Ctor } });
  Object.assign(Ctor.prototype, methods);
  Ctor.initialise = initialise;
  return Ctor;
}`,
  ),
  "collections-and-symbols": c(
    "boss",
    "graph",
    "Friend graph",
    "Write `class Graph` with `add(a, b)` (both ways), `friends(a)` (a `Set` copy), `distance(a, b)` (fewest steps, `-1` if unconnected) and make it iterable over its people in insertion order. People can be any value, including objects.",
    js`class Graph {
  add(a, b) {}
  friends(a) {}
  distance(a, b) {}
}`,
    [
      [
        "connects both ways",
        'const g = new Graph(); g.add("a", "b"); assert.ok(g.friends("a").has("b")); assert.ok(g.friends("b").has("a"))',
      ],
      [
        "shortest path",
        'const g = new Graph(); g.add("a", "b"); g.add("b", "c"); g.add("c", "d"); g.add("a", "c"); assert.equal(g.distance("a", "d"), 2); assert.equal(g.distance("a", "a"), 0); assert.equal(g.distance("a", "z"), -1)',
      ],
      [
        "copies and iterates",
        "const g = new Graph(); const x = {}, y = {}; g.add(x, y); g.friends(x).clear(); assert.equal(g.friends(x).size, 1); assert.deepEqual([...g], [x, y])",
      ],
    ],
    ["A `Map` from person to `Set`.", "Breadth-first search finds the fewest steps."],
    js`class Graph {
  #map = new Map();
  #node(x) {
    if (!this.#map.has(x)) this.#map.set(x, new Set());
    return this.#map.get(x);
  }
  add(a, b) {
    this.#node(a).add(b);
    this.#node(b).add(a);
  }
  friends(a) {
    return new Set(this.#map.get(a));
  }
  distance(a, b) {
    if (!this.#map.has(a)) return -1;
    const steps = new Map([[a, 0]]);
    const queue = [a];
    for (const x of queue) {
      if (x === b) return steps.get(x);
      for (const next of this.#map.get(x)) {
        if (steps.has(next)) continue;
        steps.set(next, steps.get(x) + 1);
        queue.push(next);
      }
    }
    return -1;
  }
  [Symbol.iterator]() {
    return this.#map.keys();
  }
}`,
  ),
  modules: c(
    "boss",
    "module-system",
    "Module system",
    "Write `createLoader(files)` where `files[name]` is `(require, module, exports) => {}`. `require` caches, supports cycles by returning the partial exports, and removes a module from the cache if it throws.",
    js`function createLoader(files) {
  return function require(name) {
    // your code
  };
}`,
    [
      [
        "loads dependencies once",
        'let n = 0; const r = createLoader({ a: (req, m) => { m.exports = req("b") + req("b"); }, b: (req, m) => { n++; m.exports = 2; } }); assert.equal(r("a"), 4); assert.equal(n, 1)',
      ],
      [
        "cycles see partial exports",
        'const r = createLoader({ a: (req, m, e) => { e.first = 1; e.fromB = req("b").seen; e.second = 2; }, b: (req, m, e) => { const a = req("a"); e.seen = Object.keys(a).join(); } }); assert.equal(r("a").fromB, "first")',
      ],
      [
        "a failed load is retried",
        'let n = 0; const r = createLoader({ a: () => { if (++n === 1) throw new Error("x"); } }); assert.throws(() => r("a")); r("a"); assert.equal(n, 2)',
      ],
      ["unknown module", 'assert.throws(() => createLoader({})("nope"), "nope")'],
    ],
    ["Put the module object in the cache **before** running it.", "Delete it in a `catch`, then rethrow."],
    js`function createLoader(files) {
  const cache = new Map();
  return function require(name) {
    if (cache.has(name)) return cache.get(name).exports;
    if (!files[name]) throw new Error("Cannot find module " + name);
    const module = { exports: {} };
    cache.set(name, module);
    try {
      files[name](require, module, module.exports);
    } catch (error) {
      cache.delete(name);
      throw error;
    }
    return module.exports;
  };
}`,
  ),
  "array-mastery": c(
    "boss",
    "query",
    "Query builder",
    "Write `query(rows)` with chainable `where(fn)`, `sortBy(key)`, `limit(n)`, `select(...keys)` and `run()`. Each step returns a **new** query; nothing runs until `run()`.",
    js`function query(rows) {
  // your code
}`,
    [
      [
        "chains",
        'const rows = [{ n: "b", age: 30 }, { n: "a", age: 20 }, { n: "c", age: 40 }]; assert.deepEqual(query(rows).where((r) => r.age > 20).sortBy("age").limit(1).select("n").run(), [{ n: "b" }]); assert.equal(rows[0].n, "b")',
      ],
      [
        "queries are immutable",
        "const base = query([{ a: 1 }, { a: 2 }]); base.where((r) => r.a > 1); assert.equal(base.run().length, 2)",
      ],
      [
        "lazy",
        "let n = 0; const q = query([{}]).where(() => (n++, true)); assert.equal(n, 0); q.run(); assert.equal(n, 1)",
      ],
    ],
    ["Store a list of steps; `run` reduces the rows through them."],
    js`function query(rows, steps = []) {
  const add = (step) => query(rows, [...steps, step]);
  return {
    where: (fn) => add((list) => list.filter(fn)),
    sortBy: (key) => add((list) => list.toSorted((a, b) => (a[key] > b[key] ? 1 : a[key] < b[key] ? -1 : 0))),
    limit: (n) => add((list) => list.slice(0, n)),
    select: (...keys) => add((list) => list.map((row) => Object.fromEntries(keys.map((k) => [k, row[k]])))),
    run: () => steps.reduce((list, step) => step(list), rows),
  };
}`,
  ),
  promises: c(
    "boss",
    "task-queue",
    "Task queue",
    "Write `createQueue(concurrency)` with `push(task)` returning a promise of that task's result, and `onIdle()` resolving when nothing is running or waiting. A failing task rejects its own promise only.",
    js`function createQueue(concurrency) {
  // your code
}`,
    [
      [
        "limits and resolves",
        "const q = createQueue(2); let live = 0, max = 0; const job = (v) => async () => { max = Math.max(max, ++live); await new Promise((r) => setTimeout(r, 3)); live--; return v; }; const r = await Promise.all([1, 2, 3, 4].map((v) => q.push(job(v)))); assert.deepEqual(r, [1, 2, 3, 4]); assert.equal(max, 2)",
      ],
      [
        "failures stay local",
        'const q = createQueue(1); const a = q.push(async () => { throw new Error("x"); }); const b = q.push(async () => 2); await assert.rejects(a, "x"); assert.equal(await b, 2)',
      ],
      [
        "onIdle",
        "const q = createQueue(1); let done = 0; q.push(async () => done++); q.push(async () => done++); await q.onIdle(); assert.equal(done, 2); await q.onIdle()",
      ],
    ],
    ["Keep a waiting list and a running count.", "After each task settles, start the next."],
    js`function createQueue(concurrency) {
  const waiting = [];
  let running = 0;
  let idle = [];
  const next = () => {
    while (running < concurrency && waiting.length) {
      const { task, resolve, reject } = waiting.shift();
      running++;
      Promise.resolve()
        .then(task)
        .then(resolve, reject)
        .finally(() => {
          running--;
          next();
        });
    }
    if (!running && !waiting.length) idle.splice(0).forEach((done) => done());
  };
  return {
    push(task) {
      return new Promise((resolve, reject) => {
        waiting.push({ task, resolve, reject });
        next();
      });
    },
    onIdle() {
      return new Promise((resolve) => {
        idle.push(resolve);
        next();
      });
    },
  };
}`,
  ),
  "async-await-event-loop": c(
    "boss",
    "timeout-fetch",
    "Resilient request",
    "Write `request(fn, { retries, timeout })`. `fn(signal)` returns a promise. Each attempt is aborted and counted as failed after `timeout` ms. Try `retries + 1` times in all, then reject with the last error.",
    js`async function request(fn, { retries, timeout }) {
  // your code
}`,
    [
      ["returns a success", "assert.equal(await request(async () => 1, { retries: 0, timeout: 50 }), 1)"],
      [
        "retries failures",
        'let n = 0; assert.equal(await request(async () => { if (++n < 3) throw new Error("x"); return n; }, { retries: 2, timeout: 50 }), 3)',
      ],
      [
        "aborts slow attempts",
        'const signals = []; await assert.rejects(request((s) => (signals.push(s), new Promise(() => {})), { retries: 1, timeout: 5 }), "timeout"); assert.equal(signals.length, 2); assert.ok(signals.every((s) => s.aborted))',
      ],
      [
        "does not abort a success",
        "let signal; await request(async (s) => { signal = s; }, { retries: 0, timeout: 5 }); await new Promise((r) => setTimeout(r, 15)); assert.equal(signal.aborted, false)",
      ],
    ],
    [
      '`Promise.race` the call against a timer that aborts and rejects with `Error("timeout")`.',
      "Always clear the timer.",
    ],
    js`async function request(fn, { retries, timeout }) {
  let last;
  for (let i = 0; i <= retries; i++) {
    const controller = new AbortController();
    let timer;
    const expired = new Promise((_, reject) => {
      timer = setTimeout(() => {
        controller.abort();
        reject(new Error("timeout"));
      }, timeout);
    });
    try {
      return await Promise.race([fn(controller.signal), expired]);
    } catch (error) {
      last = error;
    } finally {
      clearTimeout(timer);
    }
  }
  throw last;
}`,
  ),
  iteration: c(
    "boss",
    "lazy-seq",
    "Lazy sequence",
    "Write `seq(iterable)` with `map`, `filter`, `take` (all lazy) and `toArray()`. It must work with infinite generators.",
    js`function seq(iterable) {
  // your code
}`,
    [
      [
        "infinite source",
        "function* nat() { let n = 0; for (;;) yield n++; } assert.deepEqual(seq(nat()).map((x) => x * 2).filter((x) => x % 4 === 0).take(3).toArray(), [0, 4, 8])",
      ],
      [
        "pulls only what it needs",
        "let pulled = 0; function* g() { for (;;) yield ++pulled; } seq(g()).take(2).toArray(); assert.equal(pulled, 2)",
      ],
      ["take zero", "assert.deepEqual(seq([1]).take(0).toArray(), [])"],
      ["is iterable", "assert.deepEqual([...seq([1, 2]).map((x) => x + 1)], [2, 3])"],
    ],
    ["Each step wraps the previous iterable in a generator.", "In `take`, stop **before** pulling one too many."],
    js`function seq(iterable) {
  const wrap = (generator) => seq({ [Symbol.iterator]: generator });
  return {
    [Symbol.iterator]: () => iterable[Symbol.iterator](),
    map: (fn) => wrap(function* () {
      for (const x of iterable) yield fn(x);
    }),
    filter: (fn) => wrap(function* () {
      for (const x of iterable) if (fn(x)) yield x;
    }),
    take: (n) => wrap(function* () {
      if (n <= 0) return;
      let count = 0;
      for (const x of iterable) {
        yield x;
        if (++count >= n) return;
      }
    }),
    toArray: () => [...iterable],
  };
}`,
  ),
  metaprogramming: c(
    "boss",
    "reactive",
    "Reactivity",
    "Write `reactive(obj)` and `effect(fn)`. `effect` runs `fn` at once and again whenever a property it **read** on a reactive object changes.",
    js`function reactive(obj) {
  return obj;
}

function effect(fn) {
  fn();
}`,
    [
      [
        "reruns on change",
        "const s = reactive({ a: 1 }); const seen = []; effect(() => seen.push(s.a)); s.a = 2; assert.deepEqual(seen, [1, 2])",
      ],
      [
        "ignores unread and unchanged",
        "const s = reactive({ a: 1, b: 1 }); let n = 0; effect(() => { s.a; n++; }); s.b = 2; s.a = 1; assert.equal(n, 1)",
      ],
      [
        "several effects",
        "const s = reactive({ a: 1 }); let x = 0, y = 0; effect(() => (x = s.a * 2)); effect(() => (y = s.a * 3)); s.a = 5; assert.equal(x, 10); assert.equal(y, 15)",
      ],
    ],
    [
      "Keep the currently running effect in a variable.",
      "`get` records it for that key; `set` reruns the recorded ones.",
    ],
    js`let active = null;

function reactive(obj) {
  const subscribers = new Map();
  return new Proxy(obj, {
    get(target, key, receiver) {
      if (active) {
        if (!subscribers.has(key)) subscribers.set(key, new Set());
        subscribers.get(key).add(active);
      }
      return Reflect.get(target, key, receiver);
    },
    set(target, key, value, receiver) {
      const changed = !Object.is(target[key], value);
      const ok = Reflect.set(target, key, value, receiver);
      if (changed) for (const run of [...(subscribers.get(key) ?? [])]) run();
      return ok;
    },
  });
}

function effect(fn) {
  const run = () => {
    const previous = active;
    active = run;
    try {
      fn();
    } finally {
      active = previous;
    }
  };
  run();
}`,
  ),
  "functional-and-patterns": c(
    "boss",
    "store",
    "Mini Redux",
    "Write `createStore(reducer, state)` with `getState`, `dispatch`, `subscribe` (returns unsubscribe) and support `middlewares`: a third argument of functions `(store) => (next) => (action)`, applied first to last.",
    js`function createStore(reducer, state, middlewares = []) {
  // your code
}`,
    [
      [
        "reduces",
        'const s = createStore((n, a) => (a.type === "inc" ? n + 1 : n), 0); s.dispatch({ type: "inc" }); assert.equal(s.getState(), 1)',
      ],
      [
        "notifies until unsubscribed",
        "const s = createStore((n) => n + 1, 0); let calls = 0; const off = s.subscribe(() => calls++); s.dispatch({}); off(); s.dispatch({}); assert.equal(calls, 1)",
      ],
      [
        "middleware order",
        'const log = []; const mw = (name) => () => (next) => (a) => { log.push(name); return next(a); }; const s = createStore((n) => n, 0, [mw("a"), mw("b")]); s.dispatch({}); assert.deepEqual(log, ["a", "b"])',
      ],
      [
        "middleware can dispatch",
        'const thunk = (store) => (next) => (a) => (typeof a === "function" ? a(store.dispatch) : next(a)); const s = createStore((n, a) => n + a.by, 0, [thunk]); s.dispatch((dispatch) => dispatch({ by: 3 })); assert.equal(s.getState(), 3)',
      ],
    ],
    [
      "Compose middlewares from right to left around the base dispatch.",
      "Give middleware a `dispatch` that calls the **composed** one.",
    ],
    js`function createStore(reducer, state, middlewares = []) {
  const listeners = new Set();
  let dispatch = (action) => {
    state = reducer(state, action);
    for (const listener of listeners) listener();
    return action;
  };
  const store = {
    getState: () => state,
    dispatch: (action) => dispatch(action),
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
  dispatch = middlewares.reduceRight((next, mw) => mw(store)(next), dispatch);
  return store;
}`,
  ),
  memory: c(
    "boss",
    "ttl-cache",
    "Expiring cache",
    "Write `createCache({ max, ttl, now })` with `set`, `get` and `size`. Entries expire `ttl` ms after being set (using `now()`), expired ones don't count, and beyond `max` the least recently **used** goes first.",
    js`function createCache({ max, ttl, now = Date.now }) {
  // your code
}`,
    [
      [
        "expires",
        'let t = 0; const c = createCache({ max: 5, ttl: 10, now: () => t }); c.set("a", 1); t = 9; assert.equal(c.get("a"), 1); t = 10; assert.equal(c.get("a"), undefined); assert.equal(c.size(), 0)',
      ],
      [
        "evicts least recently used",
        "const c = createCache({ max: 2, ttl: 100, now: () => 0 }); c.set(1, 1); c.set(2, 2); c.get(1); c.set(3, 3); assert.equal(c.get(2), undefined); assert.equal(c.get(1), 1)",
      ],
      [
        "expired entries make room first",
        'let t = 0; const c = createCache({ max: 2, ttl: 10, now: () => t }); c.set("old", 1); t = 5; c.set("new", 2); c.get("old"); t = 12; c.set("x", 3); assert.equal(c.get("new"), 2); assert.equal(c.size(), 2)',
      ],
    ],
    ["A `Map` of key → `{ value, expires }`.", "Sweep expired entries before evicting."],
    js`function createCache({ max, ttl, now = Date.now }) {
  const map = new Map();
  const sweep = () => {
    for (const [key, entry] of map) if (entry.expires <= now()) map.delete(key);
  };
  return {
    set(key, value) {
      sweep();
      map.delete(key);
      map.set(key, { value, expires: now() + ttl });
      if (map.size > max) map.delete(map.keys().next().value);
    },
    get(key) {
      sweep();
      const entry = map.get(key);
      if (!entry) return undefined;
      map.delete(key);
      map.set(key, entry);
      return entry.value;
    },
    size() {
      sweep();
      return map.size;
    },
  };
}`,
  ),
  "from-scratch": c(
    "boss",
    "json-stringify",
    "JSON.stringify",
    'Write `stringify(value)` without `JSON`, matching `JSON.stringify` for strings, numbers, booleans, `null`, arrays, objects, `toJSON`, skipped values (`undefined`, functions, symbols) and circular references (`TypeError`). Strings only need to escape `"`, `\\` and newline.',
    js`function stringify(value) {
  // your code
}`,
    [
      [
        "primitives",
        'for (const v of [1, -0.5, true, null, "a"]) assert.equal(stringify(v), JSON.stringify(v)); assert.equal(stringify(NaN), "null"); assert.equal(stringify(undefined), undefined)',
      ],
      ["escapes", js`assert.equal(stringify('a"b\\c\nd'), JSON.stringify('a"b\\c\nd'))`],
      [
        "nested",
        "const v = { a: [1, undefined, () => 1, { b: null }], c: undefined, d: new Date(0) }; assert.equal(stringify(v), JSON.stringify(v))",
      ],
      ["cycles throw", "const o = {}; o.self = o; assert.throws(() => stringify(o), TypeError)"],
      ["repeats are not cycles", 'const x = {}; assert.equal(stringify([x, x]), "[{},{}]")'],
    ],
    ["Call `toJSON` first.", "Track ancestors in a `Set`, removing each after its children."],
    js`function stringify(value, ancestors = new Set()) {
  if (value && typeof value.toJSON === "function") value = value.toJSON();
  if (value === null || typeof value === "boolean") return String(value);
  if (typeof value === "number") return Number.isFinite(value) ? String(value) : "null";
  if (typeof value === "string") return '"' + value.replace(/\\/g, "\\\\").replace(/"/g, '\\"').replace(/\n/g, "\\n") + '"';
  if (typeof value !== "object") return undefined;
  if (ancestors.has(value)) throw new TypeError("Converting circular structure to JSON");
  ancestors.add(value);
  const out = Array.isArray(value)
    ? "[" + value.map((v) => stringify(v, ancestors) ?? "null").join(",") + "]"
    : "{" + Object.keys(value).flatMap((k) => {
        const s = stringify(value[k], ancestors);
        return s === undefined ? [] : [stringify(k) + ":" + s];
      }).join(",") + "}";
  ancestors.delete(value);
  return out;
}`,
  ),
  "ts-advanced-types": t(
    "boss",
    "typed-path",
    "Typed deep get",
    'Write `Get<T, P>`, the type found in `T` at a dot path such as `"user.address.city"`, and `get(obj, path)` using it. A missing step gives `never` as a type and `undefined` at runtime.',
    src(
      "type Get<T, P extends string> = unknown;",
      "",
      "function get<T, P extends string>(obj: T, path: P): Get<T, P> {",
      "  return undefined as Get<T, P>;",
      "}",
    ),
    [
      ["one step", 'type T = Expect<Equal<Get<{ a: number }, "a">, number>>;'],
      ["several steps", 'type T = Expect<Equal<Get<{ a: { b: { c: string } } }, "a.b.c">, string>>;'],
      ["a wrong path is never", 'type T = Expect<Equal<Get<{ a: number }, "z">, never>>;'],
      ["get is typed", 'const v = get({ a: { b: true } }, "a.b");\ntype T = Expect<Equal<typeof v, boolean>>;'],
    ],
    ["Split the path with `${infer Head}.${infer Rest}` and recurse.", 'At runtime, `path.split(".").reduce(…)`.'],
    src(
      "type Get<T, P extends string> = P extends `${infer H}.${infer R}`",
      "  ? H extends keyof T",
      "    ? Get<T[H], R>",
      "    : never",
      "  : P extends keyof T",
      "    ? T[P]",
      "    : never;",
      "",
      "function get<T, P extends string>(obj: T, path: P): Get<T, P> {",
      '  return path.split(".").reduce<any>((value, key) => value?.[key], obj) as Get<T, P>;',
      "}",
    ),
    [
      ["reads deeply", "assert.equal(get({ a: { b: 2 } }, 'a.b'), 2)"],
      ["missing is undefined", "assert.equal(get({ a: 1 }, 'x.y'), undefined)"],
    ],
  ),
  "ts-in-practice": t(
    "boss",
    "reducer",
    "An exhaustive reducer",
    "Model a cart. `Action` is a discriminated union: `add` (with `name` and `price`), `remove` (with `name`) and `clear`. `reduce(items, action)` returns a new array and never mutates. Handle every case so that adding a new action type would be a compile error.",
    src(
      "type Item = { name: string; price: number };",
      "type Action = { type: string };",
      "",
      "function reduce(items: readonly Item[], action: Action): readonly Item[] {",
      "  return items;",
      "}",
    ),
    [
      ["Action has the three types", 'type T = Expect<Equal<Action["type"], "add" | "remove" | "clear">>;'],
      ["add needs a price", '// @ts-expect-error\nconst a: Action = { type: "add", name: "x" };'],
      ["clear takes no name", '// @ts-expect-error\nconst a: Action = { type: "clear", name: "x" };'],
      ["items stay readonly", "type T = Expect<Equal<ReturnType<typeof reduce>, readonly Item[]>>;"],
    ],
    [
      '`type Action = { type: "add"; … } | { type: "remove"; … } | { type: "clear" }`',
      "In `default`, assign the action to a `never` variable.",
    ],
    src(
      "type Item = { name: string; price: number };",
      'type Action = { type: "add"; name: string; price: number } | { type: "remove"; name: string } | { type: "clear" };',
      "",
      "function reduce(items: readonly Item[], action: Action): readonly Item[] {",
      "  switch (action.type) {",
      '    case "add":',
      "      return [...items, { name: action.name, price: action.price }];",
      '    case "remove":',
      "      return items.filter((item) => item.name !== action.name);",
      '    case "clear":',
      "      return [];",
      "    default: {",
      "      const unreachable: never = action;",
      "      return unreachable;",
      "    }",
      "  }",
      "}",
    ),
    [
      [
        "adds without mutating",
        "const a = []; const b = reduce(a, { type: 'add', name: 'x', price: 1 }); assert.equal(a.length, 0); assert.equal(b.length, 1)",
      ],
      [
        "removes and clears",
        "const a = [{ name: 'x', price: 1 }]; assert.equal(reduce(a, { type: 'remove', name: 'x' }).length, 0); assert.equal(reduce(a, { type: 'clear' }).length, 0)",
      ],
    ],
  ),
  "type-challenges": t(
    "boss",
    "route-params",
    "Route parameters",
    "Write `Params<P>`: an object with a `string` for every `:name` segment of a route. Then type `buildPath(route, params)` with it.",
    src(
      "type Params<P extends string> = Record<string, string>;",
      "",
      "function buildPath<P extends string>(route: P, params: Params<P>): string {",
      "  return route;",
      "}",
    ),
    [
      [
        "one parameter",
        'const a: Params<"/users/:id"> = { id: "1" };\ntype T = Expect<Equal<keyof Params<"/users/:id">, "id">>;',
      ],
      ["two parameters", 'type T = Expect<Equal<keyof Params<"/u/:userId/posts/:postId">, "userId" | "postId">>;'],
      ["a missing parameter is an error", '// @ts-expect-error\nbuildPath("/u/:id", {});'],
      ["no parameters, no keys", 'type T = Expect<Equal<keyof Params<"/about">, never>>;'],
    ],
    [
      "First get the union of names, then map over it.",
      "Match `${string}:${infer Name}/${infer Rest}` before `${string}:${infer Name}`.",
    ],
    src(
      "type Names<P extends string> = P extends `${string}:${infer N}/${infer R}`",
      "  ? N | Names<R>",
      "  : P extends `${string}:${infer N}`",
      "    ? N",
      "    : never;",
      "type Params<P extends string> = { [K in Names<P>]: string };",
      "",
      "function buildPath<P extends string>(route: P, params: Params<P>): string {",
      "  return route.replace(/:(\\w+)/g, (_, name: string) => (params as Record<string, string>)[name]);",
      "}",
    ),
    [["fills the route", "assert.equal(buildPath('/u/:id/p/:n', { id: '3', n: '9' }), '/u/3/p/9')"]],
  ),
};
