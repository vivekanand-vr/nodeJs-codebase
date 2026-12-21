import type { Challenge } from "../../../src/lib/content/challenge-types.ts";

export const challenges: Challenge[] = [
  {
    id: "swap",
    title: "Swap without a temp variable",
    difficulty: "easy",
    language: "js",
    prompt:
      "Write `swap([a, b])` that returns a new array `[b, a]` using **array destructuring**. The input must not change.",
    starterCode: "function swap(pair) {\n  // your code\n}\n",
    tests: [
      { name: "swaps two values", code: "assert.deepEqual(swap([1, 2]), [2, 1])" },
      { name: "does not mutate the input", code: "const p = ['x', 'y']; swap(p); assert.deepEqual(p, ['x', 'y'])" },
    ],
    hints: ["`const [first, second] = pair;`", "Return a brand-new array literal."],
    solution: "function swap([a, b]) {\n  return [b, a];\n}\n",
    xp: 20,
  },
  {
    id: "settings",
    title: "Merge settings with defaults",
    difficulty: "medium",
    language: "js",
    prompt:
      'Write `withDefaults(options)` that returns a new object with `{ theme: "dark", fontSize: 14, autosave: true }` as defaults, overridden by whatever `options` contains. `withDefaults()` with no argument must work too.',
    starterCode:
      'const DEFAULTS = { theme: "dark", fontSize: 14, autosave: true };\n\nfunction withDefaults(options) {\n  // your code\n}\n',
    tests: [
      {
        name: "no options → the defaults",
        code: 'assert.deepEqual(withDefaults(), { theme: "dark", fontSize: 14, autosave: true })',
      },
      {
        name: "overrides only what is passed",
        code: 'assert.deepEqual(withDefaults({ fontSize: 18 }), { theme: "dark", fontSize: 18, autosave: true })',
      },
      { name: "keeps extra keys", code: "assert.equal(withDefaults({ lang: 'ts' }).lang, 'ts')" },
      {
        name: "never mutates DEFAULTS",
        code: "withDefaults({ theme: 'light' }); assert.equal(DEFAULTS.theme, 'dark')",
        hidden: true,
      },
    ],
    hints: [
      "Object spread copies properties: `{ ...a, ...b }` — later keys win.",
      "Give the parameter a default: `options = {}`.",
    ],
    solution:
      'const DEFAULTS = { theme: "dark", fontSize: 14, autosave: true };\n\nfunction withDefaults(options = {}) {\n  return { ...DEFAULTS, ...options };\n}\n',
    xp: 35,
  },
  {
    id: "pick-omit",
    title: "Split an object with rest",
    difficulty: "hard",
    language: "js",
    prompt:
      "Write `splitSecret(user)` that returns `[publicUser, password]`: `publicUser` is a copy of `user` **without** the `password` key, and `password` is its value. Use object destructuring with a rest element.",
    starterCode:
      'function splitSecret(user) {\n  // your code\n}\n\nconsole.log(splitSecret({ id: 1, name: "Ann", password: "hunter2" }));\n',
    tests: [
      { name: "removes the password", code: 'assert.deepEqual(splitSecret({ id: 1, password: "p" })[0], { id: 1 })' },
      { name: "returns the password", code: 'assert.equal(splitSecret({ id: 1, password: "p" })[1], "p")' },
      {
        name: "keeps every other key",
        code: 'assert.deepEqual(splitSecret({ a: 1, b: 2, password: "x", c: 3 })[0], { a: 1, b: 2, c: 3 })',
      },
      {
        name: "doesn't mutate the input",
        code: "const u = { id: 2, password: 'z' }; splitSecret(u); assert.equal(u.password, 'z')",
        hidden: true,
      },
    ],
    hints: ["`const { password, ...rest } = user;` collects every other key into `rest`."],
    solution:
      'function splitSecret(user) {\n  const { password, ...publicUser } = user;\n  return [publicUser, password];\n}\n\nconsole.log(splitSecret({ id: 1, name: "Ann", password: "hunter2" }));\n',
    xp: 50,
  },
];
