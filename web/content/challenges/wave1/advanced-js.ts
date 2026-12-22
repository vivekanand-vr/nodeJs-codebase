import type { Challenge } from "../../../src/lib/content/challenge-types.ts";
import { c, js } from "../define.ts";

export const advancedJs: Record<string, Challenge[]> = {
  "array-mastery/modern-javascript-features": [
    c(
      "easy",
      "safe-city",
      "Optional chaining",
      'Write `city(user)` returning `user.address.city`, or `"unknown"` when anything on the way is null or undefined.',
      js`function city(user) {
  return user.address.city;
}`,
      [
        ["reads it", 'assert.equal(city({ address: { city: "Pune" } }), "Pune")'],
        ["survives gaps", 'assert.equal(city({}), "unknown"); assert.equal(city(null), "unknown")'],
        ["keeps an empty string", 'assert.equal(city({ address: { city: "" } }), "")'],
      ],
      ["Combine `?.` with `??`."],
      js`function city(user) {
  return user?.address?.city ?? "unknown";
}`,
    ),
    c(
      "medium",
      "top-three",
      "Sort a copy",
      "Write `top3(scores)`: the three highest, highest first, without changing the input.",
      js`function top3(scores) {
  return scores.sort().slice(0, 3);
}`,
      [
        ["highest numbers", "assert.deepEqual(top3([5, 100, 20, 3]), [100, 20, 5])"],
        ["input untouched", "const a = [1, 2]; top3(a); assert.deepEqual(a, [1, 2])"],
      ],
      ["`toSorted((a, b) => b - a)`."],
      js`function top3(scores) {
  return scores.toSorted((a, b) => b - a).slice(0, 3);
}`,
    ),
    c(
      "hard",
      "group",
      "Group by",
      "Write `byTeam(players)` returning a plain object from team to array of names, using `Object.groupBy` or your own loop.",
      js`function byTeam(players) {
  // your code
}`,
      [
        [
          "groups names",
          'assert.deepEqual({ ...byTeam([{ name: "a", team: "x" }, { name: "b", team: "y" }, { name: "c", team: "x" }]) }, { x: ["a", "c"], y: ["b"] })',
        ],
        ["empty", "assert.deepEqual({ ...byTeam([]) }, {})"],
      ],
      ["Collect with `(out[p.team] ??= []).push(p.name)`."],
      js`function byTeam(players) {
  const out = {};
  for (const p of players) (out[p.team] ??= []).push(p.name);
  return out;
}`,
    ),
  ],
  "async-await-event-loop/async-patterns": [
    c(
      "easy",
      "in-parallel",
      "Run in parallel",
      "`loadBoth` waits for one request before starting the next. Start both at once.",
      js`async function loadBoth(getUser, getPosts) {
  const user = await getUser();
  const posts = await getPosts();
  return { user, posts };
}`,
      [
        ["returns both", "assert.deepEqual(await loadBoth(async () => 1, async () => 2), { user: 1, posts: 2 })"],
        [
          "overlaps them",
          "let live = 0, max = 0; const f = async () => { max = Math.max(max, ++live); await new Promise((r) => setTimeout(r, 5)); live--; }; await loadBoth(f, f); assert.equal(max, 2)",
        ],
      ],
      ["`await Promise.all([...])`."],
      js`async function loadBoth(getUser, getPosts) {
  const [user, posts] = await Promise.all([getUser(), getPosts()]);
  return { user, posts };
}`,
    ),
    c(
      "medium",
      "retry",
      "Retry",
      "Write `retry(fn, times)`: call `fn` until it resolves, at most `times` calls, then reject with the last error.",
      js`async function retry(fn, times) {
  return fn();
}`,
      [
        [
          "eventually succeeds",
          'let n = 0; assert.equal(await retry(async () => { if (++n < 3) throw new Error("x"); return n; }, 5), 3)',
        ],
        [
          "gives up with the last error",
          'let n = 0; await assert.rejects(retry(async () => { throw new Error("fail " + ++n); }, 3), "fail 3")',
        ],
      ],
      ["Loop, `try` with `return await`, and remember the error."],
      js`async function retry(fn, times) {
  let last;
  for (let i = 0; i < times; i++) {
    try {
      return await fn();
    } catch (error) {
      last = error;
    }
  }
  throw last;
}`,
    ),
    c(
      "hard",
      "pool",
      "Limit concurrency",
      "Write `mapLimit(items, limit, worker)`: like `Promise.all(items.map(worker))`, but never more than `limit` running.",
      js`async function mapLimit(items, limit, worker) {
  return Promise.all(items.map(worker));
}`,
      [
        [
          "keeps order",
          "const r = await mapLimit([30, 1, 10], 2, async (ms) => { await new Promise((res) => setTimeout(res, ms)); return ms; }); assert.deepEqual(r, [30, 1, 10])",
        ],
        [
          "respects the limit",
          "let live = 0, max = 0; await mapLimit([1, 2, 3, 4, 5], 2, async () => { max = Math.max(max, ++live); await new Promise((r) => setTimeout(r, 3)); live--; }); assert.equal(max, 2)",
        ],
        ["empty", "assert.deepEqual(await mapLimit([], 2, async (x) => x), [])"],
      ],
      ["Start `limit` runners that each take the next index until none are left."],
      js`async function mapLimit(items, limit, worker) {
  const out = new Array(items.length);
  let next = 0;
  const run = async () => {
    while (next < items.length) {
      const i = next++;
      out[i] = await worker(items[i], i);
    }
  };
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, run));
  return out;
}`,
    ),
  ],
  "iteration/async-iterators-and-generators": [
    c(
      "easy",
      "collect",
      "Collect",
      "Write `collect(source)` that gathers every value of an async iterable into an array.",
      js`async function collect(source) {
  // your code
}`,
      [
        ["collects", "async function* g() { yield 1; yield 2; } assert.deepEqual(await collect(g()), [1, 2])"],
        ["works with arrays of promises", "assert.deepEqual(await collect([Promise.resolve(3)]), [3])"],
      ],
      ["`for await (const x of source)`."],
      js`async function collect(source) {
  const out = [];
  for await (const x of source) out.push(x);
  return out;
}`,
    ),
    c(
      "medium",
      "pages",
      "Paginate",
      "Write `items(fetchPage)`, an async generator. `fetchPage(n)` resolves to an array; keep asking for page 1, 2, 3… until one is empty, yielding items one by one.",
      js`async function* items(fetchPage) {
  // your code
}`,
      [
        [
          "yields every item",
          "const pages = { 1: [1, 2], 2: [3] }; const out = []; for await (const x of items(async (n) => pages[n] ?? [])) out.push(x); assert.deepEqual(out, [1, 2, 3])",
        ],
        [
          "stops asking when you stop",
          "let calls = 0; for await (const x of items(async () => (calls++, [1, 2]))) break; assert.equal(calls, 1)",
        ],
      ],
      ["Loop forever; `return` on an empty page; `yield*` the page."],
      js`async function* items(fetchPage) {
  for (let n = 1; ; n++) {
    const page = await fetchPage(n);
    if (!page.length) return;
    yield* page;
  }
}`,
    ),
    c(
      "hard",
      "merge",
      "Merge two streams",
      "Write `merge(a, b)`, an async generator yielding values from both async iterables as soon as each arrives.",
      js`async function* merge(a, b) {
  yield* a;
  yield* b;
}`,
      [
        [
          "interleaves by time",
          'const wait = (ms) => new Promise((r) => setTimeout(r, ms)); async function* g(list) { for (const [ms, v] of list) { await wait(ms); yield v; } } const out = []; for await (const v of merge(g([[5, "a"], [30, "c"]]), g([[15, "b"]]))) out.push(v); assert.deepEqual(out, ["a", "b", "c"])',
        ],
      ],
      ["Keep one pending `next()` per source and `Promise.race` them."],
      js`async function* merge(a, b) {
  const pending = new Map();
  const pull = (it) => pending.set(it, it.next().then((result) => ({ it, result })));
  pull(a[Symbol.asyncIterator]());
  pull(b[Symbol.asyncIterator]());
  while (pending.size) {
    const { it, result } = await Promise.race(pending.values());
    if (result.done) pending.delete(it);
    else {
      pull(it);
      yield result.value;
    }
  }
}`,
    ),
  ],
  "metaprogramming/proxy-and-reflect": [
    c(
      "easy",
      "default",
      "Default values",
      "Write `withDefault(obj, fallback)`: reading a missing property returns `fallback`.",
      js`function withDefault(obj, fallback) {
  return obj;
}`,
      [["missing and present", 'const o = withDefault({ a: 0 }, "?"); assert.equal(o.a, 0); assert.equal(o.zzz, "?")']],
      ["A `get` trap with `key in target`."],
      js`function withDefault(obj, fallback) {
  return new Proxy(obj, {
    get: (target, key, receiver) => (key in target ? Reflect.get(target, key, receiver) : fallback),
  });
}`,
    ),
    c(
      "medium",
      "validate",
      "Validate writes",
      "Write `numbersOnly(obj)`: assigning a non-number throws a `TypeError`.",
      js`function numbersOnly(obj) {
  return obj;
}`,
      [
        ["accepts numbers", "const o = numbersOnly({}); o.a = 1; assert.equal(o.a, 1)"],
        ["rejects others", 'const o = numbersOnly({}); assert.throws(() => { o.a = "1"; }, TypeError)'],
      ],
      ["The `set` trap returns `Reflect.set(...)`."],
      js`function numbersOnly(obj) {
  return new Proxy(obj, {
    set(target, key, value, receiver) {
      if (typeof value !== "number") throw new TypeError("numbers only");
      return Reflect.set(target, key, value, receiver);
    },
  });
}`,
    ),
    c(
      "hard",
      "observe",
      "Observe changes",
      "Write `observe(obj, onChange)`: call `onChange(key, value)` when a property is set to a **different** value or deleted (value `undefined`).",
      js`function observe(obj, onChange) {
  return obj;
}`,
      [
        [
          "reports sets",
          'const log = []; const o = observe({ a: 1 }, (k, v) => log.push([k, v])); o.a = 1; o.a = 2; assert.deepEqual(log, [["a", 2]])',
        ],
        [
          "reports deletes",
          'const log = []; const o = observe({ a: 1 }, (k, v) => log.push([k, v])); delete o.a; delete o.zzz; assert.deepEqual(log, [["a", undefined]])',
        ],
      ],
      ["Use `set` and `deleteProperty` traps with `Reflect`."],
      js`function observe(obj, onChange) {
  return new Proxy(obj, {
    set(target, key, value, receiver) {
      const changed = !Object.is(target[key], value);
      const ok = Reflect.set(target, key, value, receiver);
      if (ok && changed) onChange(key, value);
      return ok;
    },
    deleteProperty(target, key) {
      const had = Object.hasOwn(target, key);
      const ok = Reflect.deleteProperty(target, key);
      if (ok && had) onChange(key, undefined);
      return ok;
    },
  });
}`,
    ),
  ],
  "metaprogramming/well-known-symbols": [
    c(
      "easy",
      "iterable",
      "Make a range iterable",
      "Give `range(a, b)` an iterator so `[...range(1, 3)]` is `[1, 2, 3]`.",
      js`function range(a, b) {
  return {
    // your code
  };
}`,
      [
        ["spreads", "assert.deepEqual([...range(1, 3)], [1, 2, 3])"],
        ["can be repeated", "const r = range(2, 3); assert.deepEqual([...r], [...r])"],
      ],
      ["A generator method: `*[Symbol.iterator]() {}`."],
      js`function range(a, b) {
  return {
    *[Symbol.iterator]() {
      for (let i = a; i <= b; i++) yield i;
    },
  };
}`,
    ),
    c(
      "medium",
      "to-primitive",
      "Money conversion",
      'Write `money(amount)` so that `+m` is the number and a template string gives `"$5"`.',
      js`function money(amount) {
  return { amount };
}`,
      [
        ["numeric", "assert.equal(+money(5), 5); assert.equal(money(5) * 2, 10)"],
        ["string", 'assert.equal(String(money(5)), "$5")'],
      ],
      ["`[Symbol.toPrimitive](hint)`."],
      js`function money(amount) {
  return {
    amount,
    [Symbol.toPrimitive](hint) {
      return hint === "string" ? "$" + amount : amount;
    },
  };
}`,
    ),
    c(
      "hard",
      "has-instance",
      "Custom instanceof",
      'Create `Even` so that `n instanceof Even` is true for even numbers, and give its tag: `String(new Even())` is `"[object Even]"`.',
      js`class Even {
  // your code
}`,
      [
        ["matches even numbers", "assert.equal(2 instanceof Even, true); assert.equal(3 instanceof Even, false)"],
        ["has a tag", 'assert.equal(String(new Even()), "[object Even]")'],
      ],
      ["`static [Symbol.hasInstance](v)` and a `get [Symbol.toStringTag]()`."],
      js`class Even {
  static [Symbol.hasInstance](value) {
    return typeof value === "number" && value % 2 === 0;
  }
  get [Symbol.toStringTag]() {
    return "Even";
  }
}`,
    ),
  ],
  "functional-and-patterns/functional-programming": [
    c(
      "easy",
      "pipe",
      "Pipe",
      "Write `pipe(...fns)` that applies functions left to right.",
      js`function pipe(...fns) {
  // your code
}`,
      [
        ["left to right", "assert.equal(pipe((x) => x + 1, (x) => x * 2)(3), 8)"],
        ["no functions", "assert.equal(pipe()(7), 7)"],
      ],
      ["`reduce` over the functions."],
      js`function pipe(...fns) {
  return (input) => fns.reduce((value, fn) => fn(value), input);
}`,
    ),
    c(
      "medium",
      "memoize",
      "Memoize",
      "Write `memoize(fn)` for one-argument functions.",
      js`function memoize(fn) {
  return fn;
}`,
      [
        [
          "caches",
          "let n = 0; const f = memoize((x) => (n++, x * 2)); assert.equal(f(2), 4); assert.equal(f(2), 4); assert.equal(n, 1)",
        ],
        [
          "caches falsy results",
          "let n = 0; const f = memoize(() => (n++, undefined)); f(1); f(1); assert.equal(n, 1)",
        ],
      ],
      ["Use a `Map` and `has`, not a truthiness check."],
      js`function memoize(fn) {
  const cache = new Map();
  return (x) => {
    if (!cache.has(x)) cache.set(x, fn(x));
    return cache.get(x);
  };
}`,
    ),
    c(
      "hard",
      "transduce",
      "One pass",
      "Write `mapFilter(list, map, keep)` using a **single** `reduce`: map each item, keep the results that pass, and visit every item once.",
      js`function mapFilter(list, map, keep) {
  // your code
}`,
      [
        ["maps then filters", "assert.deepEqual(mapFilter([1, 2, 3], (n) => n * 10, (n) => n > 10), [20, 30])"],
        [
          "one pass, interleaved",
          'const log = []; mapFilter([1, 2], (n) => (log.push("m" + n), n), (n) => (log.push("k" + n), true)); assert.deepEqual(log, ["m1", "k1", "m2", "k2"])',
        ],
      ],
      ["Inside the reducer, map first, then push if it passes."],
      js`function mapFilter(list, map, keep) {
  return list.reduce((out, item) => {
    const value = map(item);
    if (keep(value)) out.push(value);
    return out;
  }, []);
}`,
    ),
  ],
  "functional-and-patterns/design-patterns": [
    c(
      "easy",
      "singleton",
      "Singleton",
      "Write `once(create)`: every call returns the same instance, created on first use.",
      js`function once(create) {
  return create;
}`,
      [
        [
          "same instance",
          "let n = 0; const get = once(() => ({ id: ++n })); assert.equal(get(), get()); assert.equal(n, 1)",
        ],
      ],
      ["Remember whether you created it."],
      js`function once(create) {
  let instance;
  let done = false;
  return () => {
    if (!done) {
      instance = create();
      done = true;
    }
    return instance;
  };
}`,
    ),
    c(
      "medium",
      "observer",
      "Pub/sub",
      "Write `createBus()` with `on(event, fn)` (returns an unsubscribe function) and `emit(event, data)`.",
      js`function createBus() {
  // your code
}`,
      [
        [
          "delivers",
          'const b = createBus(); const got = []; b.on("a", (x) => got.push(x)); b.on("a", (x) => got.push(x * 2)); b.emit("a", 1); b.emit("b", 9); assert.deepEqual(got, [1, 2])',
        ],
        [
          "unsubscribes",
          'const b = createBus(); let n = 0; const off = b.on("a", () => n++); off(); b.emit("a"); assert.equal(n, 0)',
        ],
      ],
      ["A `Map` of event → `Set` of functions."],
      js`function createBus() {
  const events = new Map();
  return {
    on(event, fn) {
      if (!events.has(event)) events.set(event, new Set());
      events.get(event).add(fn);
      return () => events.get(event).delete(fn);
    },
    emit(event, data) {
      for (const fn of events.get(event) ?? []) fn(data);
    },
  };
}`,
    ),
    c(
      "hard",
      "undo",
      "Command with undo",
      "Write `createEditor()` with `type(text)`, `undo()`, `redo()` and `text()`. Typing after an undo clears the redo history.",
      js`function createEditor() {
  // your code
}`,
      [
        [
          "undo and redo",
          'const e = createEditor(); e.type("ab"); e.type("c"); e.undo(); assert.equal(e.text(), "ab"); e.redo(); assert.equal(e.text(), "abc")',
        ],
        [
          "typing clears redo",
          'const e = createEditor(); e.type("a"); e.undo(); e.type("b"); e.redo(); assert.equal(e.text(), "b")',
        ],
        ["undo on empty is safe", 'const e = createEditor(); e.undo(); e.redo(); assert.equal(e.text(), "")'],
      ],
      ["Keep two stacks of past and future states."],
      js`function createEditor() {
  let current = "";
  let past = [];
  let future = [];
  return {
    type(text) {
      past.push(current);
      current += text;
      future = [];
    },
    undo() {
      if (!past.length) return;
      future.push(current);
      current = past.pop();
    },
    redo() {
      if (!future.length) return;
      past.push(current);
      current = future.pop();
    },
    text: () => current,
  };
}`,
    ),
  ],
  "memory/memory-management-and-leaks": [
    c(
      "easy",
      "cleanup",
      "Clean up the listener",
      "`watch` adds a listener and never removes it. Return a function that removes it.",
      js`function watch(target, onPing) {
  target.addEventListener("ping", () => onPing());
}`,
      [
        [
          "still listens",
          'const t = new EventTarget(); let n = 0; watch(t, () => n++); t.dispatchEvent(new Event("ping")); assert.equal(n, 1)',
        ],
        [
          "can be stopped",
          'const t = new EventTarget(); let n = 0; const stop = watch(t, () => n++); stop(); t.dispatchEvent(new Event("ping")); assert.equal(n, 0)',
        ],
      ],
      ["Keep a reference to the handler so you can remove the same function."],
      js`function watch(target, onPing) {
  const handler = () => onPing();
  target.addEventListener("ping", handler);
  return () => target.removeEventListener("ping", handler);
}`,
    ),
    c(
      "medium",
      "bounded",
      "Bound the cache",
      "This cache grows forever. Keep at most `max` entries, dropping the oldest.",
      js`function createCache(max) {
  const map = new Map();
  return {
    set: (k, v) => map.set(k, v),
    get: (k) => map.get(k),
    size: () => map.size,
  };
}`,
      [
        [
          "stays bounded",
          "const c = createCache(2); c.set(1, 1); c.set(2, 2); c.set(3, 3); assert.equal(c.size(), 2); assert.equal(c.get(1), undefined); assert.equal(c.get(3), 3)",
        ],
      ],
      ["`map.keys().next().value` is the oldest key."],
      js`function createCache(max) {
  const map = new Map();
  return {
    set(k, v) {
      map.set(k, v);
      if (map.size > max) map.delete(map.keys().next().value);
    },
    get: (k) => map.get(k),
    size: () => map.size,
  };
}`,
    ),
    c(
      "hard",
      "weak-memo",
      "Memoize without leaking",
      "Write `memoizeByObject(fn)` that caches per object argument **without** keeping the object alive.",
      js`function memoizeByObject(fn) {
  const cache = new Map();
  return (obj) => {
    if (!cache.has(obj)) cache.set(obj, fn(obj));
    return cache.get(obj);
  };
}`,
      [
        [
          "caches",
          "let n = 0; const f = memoizeByObject(() => ++n); const o = {}; assert.equal(f(o), 1); assert.equal(f(o), 1); assert.equal(f({}), 2)",
        ],
        [
          "uses a weak cache",
          "const RealMap = globalThis.Map; let used = 0; const set = RealMap.prototype.set; RealMap.prototype.set = function (...a) { used++; return set.apply(this, a); }; try { memoizeByObject(() => 1)({}); } finally { RealMap.prototype.set = set; } assert.equal(used, 0)",
        ],
      ],
      ["`WeakMap` holds its keys weakly."],
      js`function memoizeByObject(fn) {
  const cache = new WeakMap();
  return (obj) => {
    if (!cache.has(obj)) cache.set(obj, fn(obj));
    return cache.get(obj);
  };
}`,
    ),
  ],
  "memory/weak-ref-and-finalization-registry": [
    c(
      "easy",
      "weak-get",
      "Hold weakly",
      "Write `weakHolder(obj)` returning a function that gives the object back while it is alive, using `WeakRef`.",
      js`function weakHolder(obj) {
  // your code
}`,
      [
        ["returns the object", "const o = {}; assert.equal(weakHolder(o)(), o)"],
        [
          "uses WeakRef",
          "const Real = WeakRef; let made = 0; globalThis.WeakRef = class extends Real { constructor(t) { super(t); made++; } }; try { weakHolder({}); } finally { globalThis.WeakRef = Real; } assert.equal(made, 1)",
        ],
      ],
      ["`new WeakRef(obj)` and `ref.deref()`."],
      js`function weakHolder(obj) {
  const ref = new WeakRef(obj);
  return () => ref.deref();
}`,
    ),
    c(
      "medium",
      "weak-cache",
      "A cache that lets go",
      "Write `createWeakCache(load)`: `get(key)` returns the cached object while it is alive, else calls `load(key)` again.",
      js`function createWeakCache(load) {
  return {
    get(key) {
      return load(key);
    },
  };
}`,
      [
        [
          "reuses a live value",
          'let n = 0; const c = createWeakCache((k) => ({ k, n: ++n })); const a = c.get("x"); assert.equal(c.get("x"), a); assert.equal(n, 1)',
        ],
        ["separate keys", 'const c = createWeakCache((k) => ({ k })); assert.notEqual(c.get("a"), c.get("b"))'],
      ],
      ["A `Map` from key to `WeakRef`."],
      js`function createWeakCache(load) {
  const refs = new Map();
  return {
    get(key) {
      let value = refs.get(key)?.deref();
      if (value === undefined) {
        value = load(key);
        refs.set(key, new WeakRef(value));
      }
      return value;
    },
  };
}`,
    ),
    c(
      "hard",
      "registry",
      "Track and release",
      "Write `tracker(registryClass)` with `track(obj, name)` and `untrack(obj)`. The registry's callback adds the name to `tracker.collected`. Use the given class so it can be tested.",
      js`function tracker(registryClass = FinalizationRegistry) {
  const collected = [];
  // your code
  return { collected, track(obj, name) {}, untrack(obj) {} };
}`,
      [
        [
          "registers, collects and unregisters",
          'let cb; const calls = []; class Fake { constructor(f) { cb = f; } register(...a) { calls.push(["reg", a[1], a[2] === a[0]]); } unregister(t) { calls.push(["un", t]); } } const t = tracker(Fake); const o = {}; t.track(o, "a"); t.untrack(o); cb("a"); assert.deepEqual(calls, [["reg", "a", true], ["un", o]]); assert.deepEqual(t.collected, ["a"])',
        ],
      ],
      ["Pass the object itself as the unregister token."],
      js`function tracker(registryClass = FinalizationRegistry) {
  const collected = [];
  const registry = new registryClass((name) => collected.push(name));
  return {
    collected,
    track(obj, name) {
      registry.register(obj, name, obj);
    },
    untrack(obj) {
      registry.unregister(obj);
    },
  };
}`,
    ),
  ],
};
