import type { Challenge } from "../../../src/lib/content/challenge-types.ts";

export const challenges: Challenge[] = [
  {
    id: "first",
    title: "A generic first()",
    difficulty: "easy",
    language: "ts",
    prompt:
      'Write a generic `first<T>(items: T[]): T | undefined`. The return type must follow the input: `first([1, 2])` is `number | undefined`, `first(["a"])` is `string | undefined`. No `any`. The code must type-check.',
    starterCode:
      "function first(items) {\n  return items[0];\n}\n\nconst n: number | undefined = first([1, 2, 3]);\nconsole.log(n);\n",
    mustCompile: true,
    tests: [
      { name: "returns the first item", code: "assert.equal(first([7, 8]), 7)" },
      { name: "undefined for an empty array", code: "assert.equal(first([]), undefined)" },
    ],
    hints: ["Declare a type parameter: `function first<T>(items: T[]): T | undefined`."],
    solution:
      "function first<T>(items: T[]): T | undefined {\n  return items[0];\n}\n\nconst n: number | undefined = first([1, 2, 3]);\nconsole.log(n);\n",
    xp: 20,
  },
  {
    id: "pluck",
    title: "Type-safe pluck with keyof",
    difficulty: "medium",
    language: "ts",
    prompt:
      'Write `pluck<T, K extends keyof T>(items: T[], key: K): T[K][]` that returns the `key` of every item. Then make the **last line** a compile error on purpose: plucking a key that doesn\'t exist (`"nope"`) must be rejected by the compiler with error **TS2345**. Keep it — the test expects that error.',
    starterCode:
      'const users = [\n  { id: 1, name: "Ann" },\n  { id: 2, name: "Bo" },\n];\n\nfunction pluck(items: any[], key: string): any[] {\n  return items.map((item) => item[key]);\n}\n\nconst names: string[] = pluck(users, "name");\nconsole.log(names);\n// @ts-expect-error — remove this line when pluck is typed\npluck(users, "nope");\n',
    mustNotCompile: 2345,
    tests: [
      { name: "plucks values", code: 'assert.deepEqual(pluck([{ a: 1 }, { a: 2 }], "a"), [1, 2])' },
      { name: "plucks names", code: 'assert.deepEqual(pluck(users, "name"), ["Ann", "Bo"])' },
    ],
    hints: [
      "`K extends keyof T` limits `key` to real property names.",
      "The element type of the result is `T[K]` (an indexed access type).",
      'Delete the `@ts-expect-error` line so the compiler reports TS2345 on `"nope"`.',
    ],
    solution:
      'const users = [\n  { id: 1, name: "Ann" },\n  { id: 2, name: "Bo" },\n];\n\nfunction pluck<T, K extends keyof T>(items: T[], key: K): T[K][] {\n  return items.map((item) => item[key]);\n}\n\nconst names: string[] = pluck(users, "name");\nconsole.log(names);\npluck(users, "nope");\n',
    xp: 35,
  },
  {
    id: "typed-emitter",
    title: "A typed event emitter",
    difficulty: "hard",
    language: "ts",
    prompt:
      "Finish `Emitter<Events>` so that `on(event, handler)` and `emit(event, payload)` are checked against the `Events` map: the handler's parameter has the right payload type, and unknown event names don't compile. `emit` calls every handler for that event. The whole file must type-check with no `any`.",
    starterCode:
      'type AppEvents = {\n  login: { userId: string };\n  logout: undefined;\n  error: Error;\n};\n\nclass Emitter<Events> {\n  // your code: on(event, handler) and emit(event, payload)\n}\n\nconst bus = new Emitter<AppEvents>();\nbus.on("login", (e) => console.log("hello", e.userId));\nbus.emit("login", { userId: "u1" });\n',
    mustCompile: true,
    tests: [
      {
        name: "calls handlers with the payload",
        code: "const b = new Emitter(); const got = []; b.on('x', (p) => got.push(p)); b.emit('x', 1); b.emit('x', 2); assert.deepEqual(got, [1, 2])",
      },
      {
        name: "supports several handlers",
        code: "const b = new Emitter(); let n = 0; b.on('x', () => n++); b.on('x', () => n++); b.emit('x', null); assert.equal(n, 2)",
      },
      { name: "emitting with no handlers is fine", code: "new Emitter().emit('nothing', 1)" },
    ],
    hints: [
      "Store handlers per event: `private handlers: { [K in keyof Events]?: Array<(payload: Events[K]) => void> } = {};`",
      "Make the methods generic: `on<K extends keyof Events>(event: K, handler: (payload: Events[K]) => void)`.",
      "`(this.handlers[event] ??= []).push(handler);`",
    ],
    solution:
      'type AppEvents = {\n  login: { userId: string };\n  logout: undefined;\n  error: Error;\n};\n\nclass Emitter<Events> {\n  private handlers: { [K in keyof Events]?: Array<(payload: Events[K]) => void> } = {};\n\n  on<K extends keyof Events>(event: K, handler: (payload: Events[K]) => void): void {\n    (this.handlers[event] ??= []).push(handler);\n  }\n\n  emit<K extends keyof Events>(event: K, payload: Events[K]): void {\n    for (const handler of this.handlers[event] ?? []) handler(payload);\n  }\n}\n\nconst bus = new Emitter<AppEvents>();\nbus.on("login", (e) => console.log("hello", e.userId));\nbus.emit("login", { userId: "u1" });\n',
    xp: 50,
  },
];
