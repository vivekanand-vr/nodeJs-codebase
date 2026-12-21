import type { Challenge } from "../../../src/lib/content/challenge-types.ts";

export const challenges: Challenge[] = [
  {
    id: "greet",
    title: "Greeting with a default parameter",
    difficulty: "easy",
    language: "js",
    prompt:
      'Write `greet(name, greeting)` that returns `"<greeting>, <name>!"`. When no greeting is passed, use `"Hello"`.\n\n`greet("Ann")` → `"Hello, Ann!"`, `greet("Bo", "Hi")` → `"Hi, Bo!"`',
    starterCode: 'function greet(name, greeting) {\n  // your code\n}\n\nconsole.log(greet("Ann"));\n',
    tests: [
      { name: "uses the default greeting", code: 'assert.equal(greet("Ann"), "Hello, Ann!")' },
      { name: "uses a custom greeting", code: 'assert.equal(greet("Bo", "Hi"), "Hi, Bo!")' },
      {
        name: "undefined falls back to the default",
        code: 'assert.equal(greet("Cy", undefined), "Hello, Cy!")',
        hidden: true,
      },
    ],
    hints: [
      "A default parameter looks like `function f(a, b = 1) {}`.",
      "Build the string with a template literal: `${greeting}, ${name}!`",
    ],
    solution:
      'function greet(name, greeting = "Hello") {\n  return `${greeting}, ${name}!`;\n}\n\nconsole.log(greet("Ann"));\n',
    xp: 20,
  },
  {
    id: "sum-all",
    title: "Sum any number of arguments",
    difficulty: "easy",
    language: "js",
    prompt: "Write `sum(...nums)` that adds up every argument it gets. `sum()` is `0`; `sum(1, 2, 3)` is `6`.",
    starterCode: "function sum() {\n  // your code\n}\n",
    tests: [
      { name: "no arguments → 0", code: "assert.equal(sum(), 0)" },
      { name: "adds three numbers", code: "assert.equal(sum(1, 2, 3), 6)" },
      { name: "handles negatives and decimals", code: "assert.equal(sum(-1, 0.5, 0.5), 0)" },
    ],
    hints: [
      "Rest parameters collect the arguments into an array: `function sum(...nums)`.",
      "`reduce` with a starting value of `0` handles the empty case.",
    ],
    solution: "function sum(...nums) {\n  return nums.reduce((total, n) => total + n, 0);\n}\n",
    xp: 20,
  },
  {
    id: "compose",
    title: "Compose two functions",
    difficulty: "medium",
    language: "js",
    prompt:
      "Write `compose(f, g)` that returns a **new function** which calls `g` first and passes its result to `f`: `compose(f, g)(x) === f(g(x))`.\n\nThe returned function should forward **all** its arguments to `g`.",
    starterCode:
      "function compose(f, g) {\n  // return a function\n}\n\nconst inc = (x) => x + 1;\nconst double = (x) => x * 2;\nconsole.log(compose(inc, double)(5)); // 11\n",
    tests: [
      { name: "applies g, then f", code: "assert.equal(compose((x) => x + 1, (x) => x * 2)(5), 11)" },
      { name: "returns a function", code: 'assert.equal(typeof compose(String, Number), "function")' },
      { name: "forwards every argument to g", code: "assert.equal(compose((x) => x * 10, (a, b) => a + b)(2, 3), 50)" },
    ],
    hints: [
      "Functions can return functions: `return (...args) => …`.",
      "Call `g(...args)` and pass the result into `f`.",
    ],
    solution:
      "function compose(f, g) {\n  return (...args) => f(g(...args));\n}\n\nconst inc = (x) => x + 1;\nconst double = (x) => x * 2;\nconsole.log(compose(inc, double)(5)); // 11\n",
    xp: 35,
  },
];
