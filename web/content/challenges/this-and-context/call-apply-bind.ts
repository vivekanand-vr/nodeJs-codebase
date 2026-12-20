import type { Challenge } from "../../../src/lib/content/challenge-types.ts";

export const challenges: Challenge[] = [
  {
    id: "borrow-method",
    title: "Borrow a method with call()",
    difficulty: "easy",
    language: "js",
    prompt:
      "`describe` reads `this.name` and `this.role`. Write `describeUser(user)` that returns `describe`'s result for `user` — **without** adding `describe` to `user`.",
    starterCode:
      'function describe(prefix) {\n  return `${prefix}: ${this.name} (${this.role})`;\n}\n\nfunction describeUser(user) {\n  // your code\n}\n\nconsole.log(describeUser({ name: "Ann", role: "admin" }));\n',
    tests: [
      {
        name: "uses user as this",
        code: 'assert.equal(describeUser({ name: "Ann", role: "admin" }), "User: Ann (admin)")',
      },
      {
        name: "doesn't add a method to user",
        code: "const u = { name: 'Bo', role: 'dev' }; describeUser(u); assert.deepEqual(Object.keys(u), ['name', 'role'])",
      },
    ],
    hints: ["`fn.call(thisArg, arg1, arg2…)` calls `fn` with a chosen `this`.", 'The prefix should be `"User"`.'],
    solution:
      'function describe(prefix) {\n  return `${prefix}: ${this.name} (${this.role})`;\n}\n\nfunction describeUser(user) {\n  return describe.call(user, "User");\n}\n\nconsole.log(describeUser({ name: "Ann", role: "admin" }));\n',
    xp: 20,
  },
  {
    id: "lost-this",
    title: "Fix the lost `this`",
    difficulty: "medium",
    language: "js",
    prompt:
      "`timer.start()` schedules `this.tick` with `setTimeout`, but by the time it runs `this` is lost and `ticks` never changes. Fix `start` so that after 20 ms `timer.ticks` is `1`. Don't change `tick`.",
    starterCode:
      'const timer = {\n  ticks: 0,\n  tick() {\n    this.ticks++;\n  },\n  start() {\n    setTimeout(this.tick, 10);\n  },\n};\n\ntimer.start();\nsetTimeout(() => console.log("ticks:", timer.ticks), 20);\n',
    tests: [
      {
        name: "tick runs with the right this",
        code: "timer.ticks = 0; timer.start(); await new Promise((r) => setTimeout(r, 30)); assert.equal(timer.ticks >= 1, true)",
      },
      {
        name: "tick itself is unchanged",
        code: "const t = { ticks: 5 }; timer.tick.call(t); assert.equal(t.ticks, 6)",
      },
    ],
    hints: [
      "`this.tick` passes the function alone — the object is forgotten.",
      "`this.tick.bind(this)` or an arrow `() => this.tick()` keeps it.",
    ],
    solution:
      'const timer = {\n  ticks: 0,\n  tick() {\n    this.ticks++;\n  },\n  start() {\n    setTimeout(this.tick.bind(this), 10);\n  },\n};\n\ntimer.start();\nsetTimeout(() => console.log("ticks:", timer.ticks), 20);\n',
    xp: 35,
  },
  {
    id: "my-bind",
    title: "Implement bind()",
    difficulty: "hard",
    language: "js",
    prompt:
      "Write `myBind(fn, thisArg, ...preset)` that works like `fn.bind(thisArg, ...preset)`: it returns a function that calls `fn` with `thisArg` as `this` and the preset arguments before any new ones. Don't use the built-in `bind`.",
    starterCode: "function myBind(fn, thisArg, ...preset) {\n  // your code\n}\n",
    tests: [
      { name: "fixes this", code: "const o = { x: 3 }; assert.equal(myBind(function () { return this.x; }, o)(), 3)" },
      {
        name: "presets arguments",
        code: "const add = (a, b, c) => a + b + c; assert.equal(myBind(add, null, 1, 2)(3), 6)",
      },
      {
        name: "returns the function's result",
        code: "assert.deepEqual(myBind(function (...a) { return a; }, null, 'p')('q'), ['p', 'q'])",
      },
      {
        name: "doesn't call Function.prototype.bind",
        code: "const real = Function.prototype.bind; Function.prototype.bind = () => { throw new Error('used bind') }; try { myBind(function () { return 1 }, {})(); } finally { Function.prototype.bind = real; }",
        hidden: true,
      },
    ],
    hints: [
      "Return `(...args) => …` that calls `fn.apply(thisArg, …)`.",
      "Combine the arguments: `[...preset, ...args]`.",
    ],
    solution:
      "function myBind(fn, thisArg, ...preset) {\n  return (...args) => fn.apply(thisArg, [...preset, ...args]);\n}\n",
    xp: 50,
  },
];
