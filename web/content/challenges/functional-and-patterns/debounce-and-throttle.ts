import type { Challenge } from "../../../src/lib/content/challenge-types.ts";

export const challenges: Challenge[] = [
  {
    id: "debounce",
    title: "Debounce",
    difficulty: "easy",
    language: "js",
    prompt:
      "Write `debounce(fn, ms)`: the returned function waits until it hasn't been called for `ms` milliseconds, then calls `fn` **once** with the arguments of the last call.",
    starterCode:
      'function debounce(fn, ms) {\n  // your code\n}\n\nconst search = debounce((q) => console.log("search:", q), 20);\nsearch("j");\nsearch("ja");\nsearch("jav"); // only this one runs\n',
    tests: [
      {
        name: "calls once after a burst",
        code: "let calls = []; const d = debounce((x) => calls.push(x), 10); d(1); d(2); d(3); await new Promise((r) => setTimeout(r, 30)); assert.deepEqual(calls, [3])",
      },
      {
        name: "waits for the quiet period",
        code: "let n = 0; const d = debounce(() => n++, 20); d(); await new Promise((r) => setTimeout(r, 5)); assert.equal(n, 0)",
      },
      {
        name: "separate bursts call twice",
        code: "let n = 0; const d = debounce(() => n++, 5); d(); await new Promise((r) => setTimeout(r, 15)); d(); await new Promise((r) => setTimeout(r, 15)); assert.equal(n, 2)",
      },
    ],
    hints: [
      "Keep one `timer` variable in the closure.",
      "Every call: `clearTimeout(timer); timer = setTimeout(() => fn(...args), ms);`",
    ],
    solution:
      'function debounce(fn, ms) {\n  let timer;\n  return (...args) => {\n    clearTimeout(timer);\n    timer = setTimeout(() => fn(...args), ms);\n  };\n}\n\nconst search = debounce((q) => console.log("search:", q), 20);\nsearch("j");\nsearch("ja");\nsearch("jav"); // only this one runs\n',
    xp: 20,
  },
  {
    id: "throttle",
    title: "Throttle (leading edge)",
    difficulty: "medium",
    language: "js",
    prompt:
      "Write `throttle(fn, ms)`: the first call runs `fn` immediately; further calls are **ignored** until `ms` milliseconds have passed since the last run.",
    starterCode: "function throttle(fn, ms) {\n  // your code\n}\n",
    tests: [
      { name: "runs the first call immediately", code: "let n = 0; throttle(() => n++, 50)(); assert.equal(n, 1)" },
      {
        name: "ignores calls inside the window",
        code: "let n = 0; const t = throttle(() => n++, 50); t(); t(); t(); assert.equal(n, 1)",
      },
      {
        name: "runs again after the window",
        code: "let n = 0; const t = throttle(() => n++, 10); t(); await new Promise((r) => setTimeout(r, 25)); t(); assert.equal(n, 2)",
      },
      {
        name: "passes the arguments",
        code: "let got; throttle((a, b) => (got = a + b), 10)(2, 3); assert.equal(got, 5)",
      },
    ],
    hints: ["Remember when `fn` last ran: `let last = -Infinity`.", "Run only if `Date.now() - last >= ms`."],
    solution:
      "function throttle(fn, ms) {\n  let last = -Infinity;\n  return (...args) => {\n    const now = Date.now();\n    if (now - last >= ms) {\n      last = now;\n      fn(...args);\n    }\n  };\n}\n",
    xp: 35,
  },
  {
    id: "debounce-cancel",
    title: "Debounce with cancel() and flush()",
    difficulty: "hard",
    language: "js",
    prompt:
      "Extend debounce: `debounce(fn, ms)` returns a function with two methods. `cancel()` drops a pending call. `flush()` runs a pending call **right now** (with the last arguments) and returns its result; with nothing pending it does nothing.",
    starterCode: "function debounce(fn, ms) {\n  // your code\n}\n",
    tests: [
      {
        name: "still debounces",
        code: "let calls = []; const d = debounce((x) => calls.push(x), 10); d(1); d(2); await new Promise((r) => setTimeout(r, 25)); assert.deepEqual(calls, [2])",
      },
      {
        name: "cancel() drops the pending call",
        code: "let n = 0; const d = debounce(() => n++, 10); d(); d.cancel(); await new Promise((r) => setTimeout(r, 25)); assert.equal(n, 0)",
      },
      {
        name: "flush() runs it now with the last args",
        code: "let got = []; const d = debounce((x) => (got.push(x), x * 2), 50); d(1); d(4); assert.equal(d.flush(), 8); assert.deepEqual(got, [4])",
      },
      {
        name: "flush() doesn't run twice",
        code: "let n = 0; const d = debounce(() => n++, 10); d(); d.flush(); await new Promise((r) => setTimeout(r, 25)); assert.equal(n, 1)",
      },
      {
        name: "flush() with nothing pending is a no-op",
        code: "let n = 0; const d = debounce(() => n++, 10); d.flush(); assert.equal(n, 0)",
        hidden: true,
      },
    ],
    hints: [
      "Store `timer` and `lastArgs`; `pending` is `timer !== undefined`.",
      "`flush`: clear the timer, then call `fn(...lastArgs)` and reset the state.",
    ],
    solution:
      "function debounce(fn, ms) {\n  let timer;\n  let lastArgs;\n  const run = () => {\n    timer = undefined;\n    return fn(...lastArgs);\n  };\n  const debounced = (...args) => {\n    lastArgs = args;\n    clearTimeout(timer);\n    timer = setTimeout(run, ms);\n  };\n  debounced.cancel = () => {\n    clearTimeout(timer);\n    timer = undefined;\n  };\n  debounced.flush = () => {\n    if (timer === undefined) return undefined;\n    clearTimeout(timer);\n    return run();\n  };\n  return debounced;\n}\n",
    xp: 50,
  },
];
