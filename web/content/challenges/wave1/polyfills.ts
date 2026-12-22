/** The polyfills lab (§4, 3.10): build the built-ins yourself, without calling them. */
import type { Challenge } from "../../../src/lib/content/challenge-types.ts";
import { c, js } from "../define.ts";

export const polyfills: Challenge[] = [
  c(
    "easy",
    "my-map",
    "Array map",
    "Write `myMap(list, fn, thisArg)` without `map`. Pass `(value, index, list)` and skip holes.",
    js`function myMap(list, fn, thisArg) {
  // your code
}`,
    [
      ["maps with index", "assert.deepEqual(myMap([1, 2], (v, i) => v * 10 + i), [10, 21])"],
      [
        "skips holes",
        "let n = 0; const out = myMap([1, , 3], (v) => (n++, v)); assert.equal(n, 2); assert.equal(1 in out, false); assert.equal(out.length, 3)",
      ],
      ["uses thisArg", "assert.deepEqual(myMap([1], function (v) { return v + this.n; }, { n: 1 }), [2])"],
    ],
    ["Create `new Array(list.length)` and check `i in list`."],
    js`function myMap(list, fn, thisArg) {
  const out = new Array(list.length);
  for (let i = 0; i < list.length; i++) {
    if (i in list) out[i] = fn.call(thisArg, list[i], i, list);
  }
  return out;
}`,
  ),
  c(
    "medium",
    "my-reduce",
    "Array reduce",
    "Write `myReduce(list, fn, initial)`. Without an initial value start from the first item; an empty list with no initial value throws a `TypeError`.",
    js`function myReduce(list, fn, initial) {
  // your code
}`,
    [
      ["with initial", "assert.equal(myReduce([1, 2, 3], (a, b) => a + b, 10), 16)"],
      ["without initial", "assert.equal(myReduce([1, 2, 3], (a, b) => a + b), 6)"],
      ["undefined is a real initial value", "assert.equal(myReduce([1], (a) => a, undefined), undefined)"],
      ["empty throws", "assert.throws(() => myReduce([], (a) => a), TypeError)"],
    ],
    ["Check `arguments.length` to know whether an initial value was passed."],
    js`function myReduce(list, fn, initial) {
  let i = 0;
  let acc = initial;
  if (arguments.length < 3) {
    if (!list.length) throw new TypeError("Reduce of empty array with no initial value");
    acc = list[i++];
  }
  for (; i < list.length; i++) acc = fn(acc, list[i], i, list);
  return acc;
}`,
  ),
  c(
    "medium",
    "my-flat",
    "Array flat",
    "Write `myFlat(list, depth = 1)` without `flat` or `flatMap`.",
    js`function myFlat(list, depth = 1) {
  // your code
}`,
    [
      ["one level", "assert.deepEqual(myFlat([1, [2, [3]]]), [1, 2, [3]])"],
      ["infinite", "assert.deepEqual(myFlat([1, [2, [3, [4]]]], Infinity), [1, 2, 3, 4])"],
      ["depth zero", "assert.deepEqual(myFlat([[1]], 0), [[1]])"],
    ],
    ["Recurse with `depth - 1` when an item is an array."],
    js`function myFlat(list, depth = 1) {
  const out = [];
  for (const item of list) {
    if (Array.isArray(item) && depth > 0) out.push(...myFlat(item, depth - 1));
    else out.push(item);
  }
  return out;
}`,
  ),
  c(
    "medium",
    "my-bind",
    "Function bind",
    "Write `myBind(fn, thisArg, ...preset)` without `bind`.",
    js`function myBind(fn, thisArg, ...preset) {
  // your code
}`,
    [
      [
        "fixes this and args",
        "function f(a, b) { return [this.n, a, b]; } assert.deepEqual(myBind(f, { n: 1 }, 2)(3), [1, 2, 3])",
      ],
      [
        "ignores a later this",
        "const g = myBind(function () { return this.n; }, { n: 1 }); assert.equal(g.call({ n: 2 }), 1)",
      ],
    ],
    ["Return a function that uses `fn.apply`."],
    js`function myBind(fn, thisArg, ...preset) {
  return (...later) => fn.apply(thisArg, [...preset, ...later]);
}`,
  ),
  c(
    "medium",
    "my-curry",
    "Curry",
    "Write `curry(fn)`: collect arguments until `fn.length` of them have arrived.",
    js`function curry(fn) {
  // your code
}`,
    [
      [
        "any grouping",
        "const f = curry((a, b, c) => a + b + c); assert.equal(f(1)(2)(3), 6); assert.equal(f(1, 2)(3), 6); assert.equal(f(1)(2, 3), 6)",
      ],
      ["reusable partials", "const add = curry((a, b) => a + b)(1); assert.equal(add(1), 2); assert.equal(add(5), 6)"],
    ],
    ["Return a new function holding the arguments so far."],
    js`function curry(fn) {
  const next = (given) => (...more) => {
    const all = [...given, ...more];
    return all.length >= fn.length ? fn(...all) : next(all);
  };
  return next([]);
}`,
  ),
  c(
    "hard",
    "my-promise-all",
    "Promise.all",
    "Write `all(values)` without `Promise.all`: results keep input order, and the first rejection wins.",
    js`function all(values) {
  // your code
}`,
    [
      [
        "keeps order",
        "const r = await all([new Promise((res) => setTimeout(() => res(1), 10)), 2]); assert.deepEqual(r, [1, 2])",
      ],
      ["empty", "assert.deepEqual(await all([]), [])"],
      ["rejects fast", 'await assert.rejects(all([new Promise(() => {}), Promise.reject(new Error("x"))]), "x")'],
    ],
    ["Count how many are left; assign results by index."],
    js`function all(values) {
  return new Promise((resolve, reject) => {
    const list = [...values];
    const out = new Array(list.length);
    let left = list.length;
    if (!left) resolve(out);
    list.forEach((value, i) => {
      Promise.resolve(value).then((v) => {
        out[i] = v;
        if (--left === 0) resolve(out);
      }, reject);
    });
  });
}`,
  ),
  c(
    "hard",
    "my-promise",
    "A small Promise",
    "Write `class MyPromise` with `then(onFulfilled, onRejected)` that chains. Settle once, and run callbacks asynchronously. Don't use `Promise`; use `queueMicrotask`.",
    js`class MyPromise {
  constructor(executor) {
    // your code
  }
  // add then(onFulfilled, onRejected)
}`,
    [
      [
        "resolves asynchronously",
        "const log = []; new MyPromise((r) => r(1)).then((v) => log.push(v)); assert.deepEqual(log, []); await new Promise((r) => setTimeout(r, 1)); assert.deepEqual(log, [1])",
      ],
      [
        "chains and adopts",
        "const v = await new MyPromise((r) => r(1)).then((x) => new MyPromise((r) => setTimeout(() => r(x + 1), 1))).then((x) => x * 10); assert.equal(v, 20)",
      ],
      [
        "errors reach a later handler",
        'const v = await new MyPromise((_, j) => j("a")).then((x) => x).then(null, (e) => e + "!"); assert.equal(v, "a!")',
      ],
      ["settles once", "assert.equal(await new MyPromise((r, j) => { r(1); r(2); j(3); }), 1)"],
      ["a throw rejects", 'await assert.rejects(new MyPromise(() => { throw new Error("boom"); }), "boom")'],
    ],
    [
      "Store callbacks while pending, then schedule them with `queueMicrotask`.",
      "If `resolve` gets a thenable, call its `then` instead of settling.",
    ],
    js`class MyPromise {
  #state = "pending";
  #value;
  #queue = [];

  constructor(executor) {
    let called = false;
    const settle = (state, value) => {
      this.#state = state;
      this.#value = value;
      this.#queue.splice(0).forEach((job) => queueMicrotask(job));
    };
    const resolve = (value) => {
      if (value && typeof value.then === "function") value.then(resolve, (e) => settle("rejected", e));
      else settle("fulfilled", value);
    };
    const once = (fn) => (value) => {
      if (called) return;
      called = true;
      fn(value);
    };
    const reject = once((e) => settle("rejected", e));
    try {
      executor(once(resolve), (e) => reject(e));
    } catch (error) {
      if (!called) {
        called = true;
        settle("rejected", error);
      }
    }
  }

  then(onFulfilled, onRejected) {
    return new MyPromise((resolve, reject) => {
      const job = () => {
        const ok = this.#state === "fulfilled";
        const handler = ok ? onFulfilled : onRejected;
        if (typeof handler !== "function") return (ok ? resolve : reject)(this.#value);
        try {
          resolve(handler(this.#value));
        } catch (error) {
          reject(error);
        }
      };
      if (this.#state === "pending") this.#queue.push(job);
      else queueMicrotask(job);
    });
  }
}`,
  ),
  c(
    "hard",
    "my-emitter",
    "EventEmitter",
    "Write `class Emitter` with `on`, `once`, `off` and `emit` (returns `true` if anyone listened). `off` must also remove a `once` listener.",
    js`class Emitter {
  on(name, fn) {}
  once(name, fn) {}
  off(name, fn) {}
  emit(name, ...args) {}
}`,
    [
      [
        "on and emit",
        'const e = new Emitter(); const got = []; e.on("a", (x, y) => got.push(x + y)); assert.equal(e.emit("a", 1, 2), true); assert.equal(e.emit("b"), false); assert.deepEqual(got, [3])',
      ],
      [
        "once",
        'const e = new Emitter(); let n = 0; e.once("a", () => n++); e.emit("a"); e.emit("a"); assert.equal(n, 1)',
      ],
      [
        "off a once listener",
        'const e = new Emitter(); let n = 0; const f = () => n++; e.once("a", f); e.off("a", f); e.emit("a"); assert.equal(n, 0)',
      ],
      ["chainable", 'const e = new Emitter(); assert.equal(e.on("a", () => {}), e)'],
    ],
    ["Store wrappers with a reference to the original function."],
    js`class Emitter {
  #map = new Map();
  on(name, fn, original = fn) {
    this.#map.set(name, [...(this.#map.get(name) ?? []), { fn, original }]);
    return this;
  }
  once(name, fn) {
    const wrapper = (...args) => {
      this.off(name, fn);
      fn(...args);
    };
    return this.on(name, wrapper, fn);
  }
  off(name, fn) {
    this.#map.set(name, (this.#map.get(name) ?? []).filter((l) => l.original !== fn));
    return this;
  }
  emit(name, ...args) {
    const list = this.#map.get(name) ?? [];
    for (const l of list) l.fn(...args);
    return list.length > 0;
  }
}`,
  ),
  c(
    "hard",
    "my-deep-clone",
    "deepClone",
    "Write `deepClone(value)` without `structuredClone`: arrays, plain objects, `Date`, `Map`, `Set` and cycles.",
    js`function deepClone(value) {
  return value;
}`,
    [
      [
        "nested",
        "const a = { l: [1, { b: 2 }] }; const b = deepClone(a); assert.deepEqual(b, a); assert.notEqual(b.l[1], a.l[1])",
      ],
      [
        "special types",
        'const a = [new Date(5), new Map([["k", [1]]]), new Set([2])]; const b = deepClone(a); assert.equal(b[0].getTime(), 5); assert.notEqual(b[0], a[0]); assert.notEqual(b[1].get("k"), a[1].get("k")); assert.ok(b[2].has(2))',
      ],
      ["cycles", "const a = []; a.push(a); const b = deepClone(a); assert.equal(b[0], b)"],
    ],
    ["Remember copies in a `Map` before recursing."],
    js`function deepClone(value, seen = new Map()) {
  if (value === null || typeof value !== "object") return value;
  if (seen.has(value)) return seen.get(value);
  if (value instanceof Date) return new Date(value.getTime());
  const out = value instanceof Map ? new Map() : value instanceof Set ? new Set() : Array.isArray(value) ? [] : {};
  seen.set(value, out);
  if (value instanceof Map) value.forEach((v, k) => out.set(k, deepClone(v, seen)));
  else if (value instanceof Set) value.forEach((v) => out.add(deepClone(v, seen)));
  else Object.keys(value).forEach((k) => (out[k] = deepClone(value[k], seen)));
  return out;
}`,
  ),
];
