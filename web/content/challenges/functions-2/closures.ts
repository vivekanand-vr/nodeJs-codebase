import type { Challenge } from "../../../src/lib/content/challenge-types.ts";

export const challenges: Challenge[] = [
  {
    id: "counter",
    title: "Build a private counter",
    difficulty: "easy",
    language: "js",
    prompt:
      "Write `createCounter()` returning `{ inc, dec, value }`. `inc()` and `dec()` change the count by 1; `value()` returns it. The count starts at `0` and must be **private** — not a property of the returned object.",
    starterCode:
      "function createCounter() {\n  // your code\n}\n\nconst c = createCounter();\nc.inc();\nc.inc();\nconsole.log(c.value()); // 2\n",
    tests: [
      { name: "starts at 0", code: "assert.equal(createCounter().value(), 0)" },
      {
        name: "inc and dec work",
        code: "const c = createCounter(); c.inc(); c.inc(); c.dec(); assert.equal(c.value(), 1)",
      },
      {
        name: "counters are independent",
        code: "const a = createCounter(), b = createCounter(); a.inc(); assert.equal(b.value(), 0)",
      },
      {
        name: "state is private",
        code: "const c = createCounter(); c.inc(); assert.deepEqual(Object.keys(c).sort(), ['dec', 'inc', 'value'])",
        hidden: true,
      },
    ],
    hints: [
      "Declare `let count = 0` inside `createCounter`.",
      "The three functions close over `count` — return them in an object.",
    ],
    solution:
      "function createCounter() {\n  let count = 0;\n  return {\n    inc: () => count++,\n    dec: () => count--,\n    value: () => count,\n  };\n}\n\nconst c = createCounter();\nc.inc();\nc.inc();\nconsole.log(c.value()); // 2\n",
    xp: 20,
  },
  {
    id: "once",
    title: "once(fn)",
    difficulty: "medium",
    language: "js",
    prompt:
      "Write `once(fn)` that returns a function which calls `fn` only the **first** time. Every later call returns the first result without calling `fn` again. Arguments and `this` should be passed through on that first call.",
    starterCode:
      'function once(fn) {\n  // your code\n}\n\nconst init = once(() => {\n  console.log("initialising…");\n  return 42;\n});\nconsole.log(init(), init());\n',
    tests: [
      { name: "calls fn once", code: "let n = 0; const f = once(() => ++n); f(); f(); f(); assert.equal(n, 1)" },
      {
        name: "returns the first result every time",
        code: "const f = once((x) => x * 2); assert.equal(f(2), 4); assert.equal(f(10), 4)",
      },
      {
        name: "passes `this` through",
        code: "const o = { v: 7, get: once(function () { return this.v; }) }; assert.equal(o.get(), 7)",
        hidden: true,
      },
    ],
    hints: [
      "Keep `called` and `result` variables in the closure.",
      "Use a regular `function` (not an arrow) for the wrapper so `this` works, and call `fn.apply(this, args)`.",
    ],
    solution:
      'function once(fn) {\n  let called = false;\n  let result;\n  return function (...args) {\n    if (!called) {\n      called = true;\n      result = fn.apply(this, args);\n    }\n    return result;\n  };\n}\n\nconst init = once(() => {\n  console.log("initialising…");\n  return 42;\n});\nconsole.log(init(), init());\n',
    xp: 35,
  },
  {
    id: "memoize",
    title: "Memoize a one-argument function",
    difficulty: "hard",
    language: "js",
    prompt:
      "Write `memoize(fn)` that caches results by argument: calling the memoized function again with the same argument returns the cached value without calling `fn`. Expose the number of cached entries as `memoized.size()`.",
    starterCode:
      "function memoize(fn) {\n  // your code\n}\n\nconst slowSquare = (n) => {\n  for (let i = 0; i < 1e6; i++);\n  return n * n;\n};\nconst fastSquare = memoize(slowSquare);\nconsole.log(fastSquare(9), fastSquare(9), fastSquare.size());\n",
    tests: [
      { name: "returns fn's result", code: "assert.equal(memoize((n) => n + 1)(1), 2)" },
      {
        name: "caches by argument",
        code: "let calls = 0; const m = memoize((n) => (calls++, n)); m(1); m(1); m(2); assert.equal(calls, 2)",
      },
      {
        name: "size() counts cached entries",
        code: "const m = memoize((n) => n); m('a'); m('b'); m('a'); assert.equal(m.size(), 2)",
      },
      {
        name: "caches falsy results too",
        code: "let calls = 0; const m = memoize(() => (calls++, 0)); m(1); m(1); assert.equal(calls, 1)",
        hidden: true,
      },
    ],
    hints: [
      "A `Map` keyed by the argument is a perfect cache.",
      "Check `cache.has(arg)` — not the value — so `0` and `undefined` results are cached too.",
      "Functions are objects: `memoized.size = () => cache.size`.",
    ],
    solution:
      "function memoize(fn) {\n  const cache = new Map();\n  const memoized = (arg) => {\n    if (!cache.has(arg)) cache.set(arg, fn(arg));\n    return cache.get(arg);\n  };\n  memoized.size = () => cache.size;\n  return memoized;\n}\n\nconst slowSquare = (n) => {\n  for (let i = 0; i < 1e6; i++);\n  return n * n;\n};\nconst fastSquare = memoize(slowSquare);\nconsole.log(fastSquare(9), fastSquare(9), fastSquare.size());\n",
    xp: 50,
  },
];
