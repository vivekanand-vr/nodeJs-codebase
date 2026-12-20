/*
 * ============================================================
 *  CH 13 - Polyfills Lab: Implement Built-ins From Scratch
 * ============================================================
 *
 *  THEORY:
 *  -------
 *  A POLYFILL is code that implements a missing standard feature so
 *  older environments behave like newer ones (e.g. core-js). Writing
 *  them is the best way to prove you understand how built-ins work —
 *  and a staple of frontend & backend interviews.
 *
 *  POLYFILL CHECKLIST:
 *   1. Guard: only define if missing → if (!Array.prototype.x) { ... }
 *   2. Match the spec's signature & return value
 *   3. Handle edge cases: holes in arrays, thisArg, empty input,
 *      no initial value, non-function callbacks (TypeError)
 *   4. Don't break `this`: use regular functions on prototypes
 *   5. Make prototype methods NON-ENUMERABLE (Object.defineProperty)
 *
 *  IN THIS LAB:
 *   map · filter · reduce · flat · Function.prototype.bind (→ Module_08
 *   CH 02) · Promise (A+ core) · Promise.all/race/any · debounce/throttle
 *   (→ CH 09) · deepEqual · curry · EventEmitter (→ CH 10) · Object.groupBy
 *   · sleep/retry utilities · JSON.stringify (mini)
 *
 *  Our versions use a "my" prefix so the real built-ins stay untouched.
 * ============================================================
 */

const define = (obj, name, fn) =>
  Object.defineProperty(obj, name, { value: fn, writable: true, configurable: true, enumerable: false });

// ─── 1. Array.prototype.map ──────────────────────────────────

define(Array.prototype, "myMap", function (callback, thisArg) {
  if (typeof callback !== "function") throw new TypeError(`${callback} is not a function`);
  const result = new Array(this.length);
  for (let i = 0; i < this.length; i++) {
    if (i in this) result[i] = callback.call(thisArg, this[i], i, this); // skip holes
  }
  return result;
});
console.log([1, 2, 3].myMap((n) => n * 2));  // Output: [ 2, 4, 6 ]
console.log([1, , 3].myMap((n) => n * 2));   // Output: [ 2, <1 empty item>, 6 ]

// ─── 2. Array.prototype.filter ───────────────────────────────

define(Array.prototype, "myFilter", function (callback, thisArg) {
  const out = [];
  for (let i = 0; i < this.length; i++) {
    if (i in this && callback.call(thisArg, this[i], i, this)) out.push(this[i]);
  }
  return out;
});
console.log([5, 12, 8, 130].myFilter((n) => n > 10)); // Output: [ 12, 130 ]

// ─── 3. Array.prototype.reduce ───────────────────────────────

define(Array.prototype, "myReduce", function (callback, ...init) {
  let i = 0;
  let acc;
  if (init.length) {
    acc = init[0];
  } else {
    while (i < this.length && !(i in this)) i++; // find first present element
    if (i >= this.length) throw new TypeError("Reduce of empty array with no initial value");
    acc = this[i++];
  }
  for (; i < this.length; i++) {
    if (i in this) acc = callback(acc, this[i], i, this);
  }
  return acc;
});
console.log([1, 2, 3, 4].myReduce((a, b) => a + b));     // Output: 10
console.log([[1], [2]].myReduce((a, b) => a.concat(b), [])); // Output: [ 1, 2 ]
try {
  [].myReduce((a, b) => a + b);
} catch (e) {
  console.log(e.message); // Output: Reduce of empty array with no initial value
}

// ─── 4. Array.prototype.flat ─────────────────────────────────

define(Array.prototype, "myFlat", function (depth = 1) {
  const flatten = (arr, d) =>
    arr.reduce((acc, v) => (Array.isArray(v) && d > 0 ? acc.concat(flatten(v, d - 1)) : acc.concat([v])), []);
  return flatten(this, depth);
});
console.log([1, [2, [3, [4]]]].myFlat());         // Output: [ 1, 2, [ 3, [ 4 ] ] ]
console.log([1, [2, [3, [4]]]].myFlat(Infinity)); // Output: [ 1, 2, 3, 4 ]

// ─── 5. Object.groupBy ───────────────────────────────────────

const myGroupBy = (items, keyFn) => {
  const out = Object.create(null);
  let i = 0;
  for (const item of items) (out[keyFn(item, i++)] ??= []).push(item);
  return out;
};
console.log(myGroupBy([1, 2, 3, 4], (n) => (n % 2 ? "odd" : "even"))); // Output: [Object: null prototype] { odd: [ 1, 3 ], even: [ 2, 4 ] }

// ─── 6. curry ────────────────────────────────────────────────

const curry = (fn) => {
  const curried = (...args) => (args.length >= fn.length ? fn(...args) : (...more) => curried(...args, ...more));
  return curried;
};
const volume = curry((l, w, h) => l * w * h);
console.log(volume(2)(3)(4), volume(2, 3)(4), volume(2)(3, 4)); // Output: 24 24 24

// ─── 7. deepEqual ────────────────────────────────────────────

function deepEqual(a, b) {
  if (Object.is(a, b)) return true;
  if (typeof a !== "object" || typeof b !== "object" || a === null || b === null) return false;
  if (Object.getPrototypeOf(a) !== Object.getPrototypeOf(b)) return false;
  if (a instanceof Date) return a.getTime() === b.getTime();
  if (a instanceof Map || a instanceof Set) {
    if (a.size !== b.size) return false;
    return deepEqual([...a], [...b]);
  }
  const keysA = Reflect.ownKeys(a);
  const keysB = Reflect.ownKeys(b);
  if (keysA.length !== keysB.length) return false;
  return keysA.every((k) => Object.hasOwn(b, k) && deepEqual(a[k], b[k]));
}
console.log(deepEqual({ a: [1, { b: 2 }] }, { a: [1, { b: 2 }] })); // Output: true
console.log(deepEqual({ a: 1 }, { a: "1" }));                      // Output: false
console.log(deepEqual(NaN, NaN), deepEqual([1, 2], { 0: 1, 1: 2 })); // Output: true false

// ─── 8. A MINIMAL PROMISE (core of Promises/A+) ──────────────

class MyPromise {
  #state = "pending";
  #value;
  #handlers = [];

  constructor(executor) {
    const settle = (state, value) => {
      if (this.#state !== "pending") return; // settle only once
      // Adopt the state of thenables passed to resolve()
      if (state === "fulfilled" && value && typeof value.then === "function") {
        return value.then((v) => settle("fulfilled", v), (e) => settle("rejected", e));
      }
      this.#state = state;
      this.#value = value;
      this.#handlers.forEach((h) => this.#run(h));
      this.#handlers = [];
    };
    try {
      executor((v) => settle("fulfilled", v), (e) => settle("rejected", e));
    } catch (e) {
      settle("rejected", e);
    }
  }

  #run({ onFulfilled, onRejected, resolve, reject }) {
    queueMicrotask(() => { // handlers are ALWAYS async
      const cb = this.#state === "fulfilled" ? onFulfilled : onRejected;
      if (typeof cb !== "function") {
        return this.#state === "fulfilled" ? resolve(this.#value) : reject(this.#value); // pass through
      }
      try {
        resolve(cb(this.#value));
      } catch (e) {
        reject(e);
      }
    });
  }

  then(onFulfilled, onRejected) {
    return new MyPromise((resolve, reject) => {
      const h = { onFulfilled, onRejected, resolve, reject };
      this.#state === "pending" ? this.#handlers.push(h) : this.#run(h);
    });
  }
  catch(onRejected) {
    return this.then(undefined, onRejected);
  }
  finally(fn) {
    return this.then(
      (v) => MyPromise.resolve(fn()).then(() => v),
      (e) => MyPromise.resolve(fn()).then(() => { throw e; })
    );
  }
  static resolve(v) {
    return v instanceof MyPromise ? v : new MyPromise((r) => r(v));
  }
  static reject(e) {
    return new MyPromise((_, r) => r(e));
  }
  static all(items) {
    return new MyPromise((resolve, reject) => {
      const arr = [...items];
      const out = [];
      let left = arr.length;
      if (!left) return resolve(out);
      arr.forEach((p, i) => MyPromise.resolve(p).then((v) => { out[i] = v; if (--left === 0) resolve(out); }, reject));
    });
  }
  static race(items) {
    return new MyPromise((resolve, reject) => {
      for (const p of items) MyPromise.resolve(p).then(resolve, reject);
    });
  }
  static any(items) {
    return new MyPromise((resolve, reject) => {
      const arr = [...items];
      const errors = [];
      let left = arr.length;
      if (!left) return reject(new AggregateError([], "All promises were rejected"));
      arr.forEach((p, i) => MyPromise.resolve(p).then(resolve, (e) => {
        errors[i] = e;
        if (--left === 0) reject(new AggregateError(errors, "All promises were rejected"));
      }));
    });
  }
}

const order = [];
new MyPromise((resolve) => {
  order.push("executor (sync)");
  resolve(1);
})
  .then((v) => {
    order.push(`then ${v}`);
    return new MyPromise((r) => setTimeout(() => r(v + 1), 5)); // async chaining
  })
  .then((v) => {
    order.push(`then ${v}`);
    throw new Error("boom");
  })
  .then(() => order.push("skipped"))
  .catch((e) => order.push(`caught ${e.message}`))
  .finally(() => {
    order.push("finally");
    console.log(order.join(" → "));
    // Output: executor (sync) → sync after → then 1 → then 2 → caught boom → finally
  });
order.push("sync after");

MyPromise.all([1, MyPromise.resolve(2), new MyPromise((r) => setTimeout(() => r(3), 1))]).then((v) =>
  console.log("MyPromise.all:", v) // Output: MyPromise.all: [ 1, 2, 3 ]
);
MyPromise.any([MyPromise.reject("x"), MyPromise.resolve("first ok")]).then((v) =>
  console.log("MyPromise.any:", v) // Output: MyPromise.any: first ok
);

// Works with await because it's a "thenable"
(async () => {
  console.log("awaited:", await new MyPromise((r) => setTimeout(() => r("thenable!"), 10))); // Output: awaited: thenable!
})();

// ─── 9. MINI JSON.stringify ──────────────────────────────────

function myStringify(value) {
  if (value === null) return "null";
  const t = typeof value;
  if (t === "string") return `"${value.replace(/\\/g, "\\\\").replace(/"/g, '\\"').replace(/\n/g, "\\n")}"`;
  if (t === "number") return Number.isFinite(value) ? String(value) : "null";
  if (t === "boolean") return String(value);
  if (t === "undefined" || t === "function" || t === "symbol") return undefined;
  if (typeof value.toJSON === "function") return myStringify(value.toJSON());
  if (Array.isArray(value)) return `[${value.map((v) => myStringify(v) ?? "null").join(",")}]`;
  const parts = Object.keys(value)
    .map((k) => [k, myStringify(value[k])])
    .filter(([, v]) => v !== undefined)
    .map(([k, v]) => `${myStringify(k)}:${v}`);
  return `{${parts.join(",")}}`;
}
const sample = { a: 1, b: "q\"t", c: [1, undefined, NaN], d: undefined, e: new Date(0), f: { g: true } };
console.log(myStringify(sample) === JSON.stringify(sample)); // Output: true
console.log(myStringify(sample)); // Output: {"a":1,"b":"q\"t","c":[1,null,null],"e":"1970-01-01T00:00:00.000Z","f":{"g":true}}
