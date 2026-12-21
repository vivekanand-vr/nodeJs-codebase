import type { Challenge } from "../../../src/lib/content/challenge-types.ts";

export const challenges: Challenge[] = [
  {
    id: "schedule-order",
    title: "Schedule the right queue",
    difficulty: "easy",
    language: "js",
    prompt:
      'Make the program print `start`, `end`, `microtask`, `timeout` — in that order. Log `"microtask"` from a **microtask** (`queueMicrotask` or a promise) and `"timeout"` from a **macrotask** (`setTimeout`). Don\'t move the two existing lines.',
    starterCode: 'console.log("start");\n\n// schedule the two logs here\n\nconsole.log("end");\n',
    expectedConsole: ["start", "end", "microtask", "timeout"],
    hints: [
      "Synchronous code always finishes first.",
      "The microtask queue drains completely before the next macrotask (timer) runs.",
    ],
    solution:
      'console.log("start");\n\nsetTimeout(() => console.log("timeout"), 0);\nqueueMicrotask(() => console.log("microtask"));\n\nconsole.log("end");\n',
    xp: 20,
  },
  {
    id: "sequential",
    title: "Run async tasks one after another",
    difficulty: "medium",
    language: "js",
    prompt:
      "Write `async function runInSequence(tasks)` where `tasks` is an array of functions that return promises. Start each task only after the previous one has finished, and resolve with all results in order.",
    starterCode:
      'const sleep = (ms) => new Promise((r) => setTimeout(r, ms));\n\nasync function runInSequence(tasks) {\n  // your code\n}\n\nconst log = [];\nconst task = (name, ms) => async () => {\n  log.push(`start ${name}`);\n  await sleep(ms);\n  log.push(`end ${name}`);\n  return name;\n};\nrunInSequence([task("a", 20), task("b", 5)]).then((r) => console.log(r, log));\n',
    tests: [
      {
        name: "resolves with results in order",
        code: "assert.deepEqual(await runInSequence([async () => 1, async () => 2]), [1, 2])",
      },
      {
        name: "never overlaps tasks",
        code: "const events = []; const t = (n, ms) => async () => { events.push('+' + n); await sleep(ms); events.push('-' + n); return n; }; await runInSequence([t('a', 15), t('b', 1)]); assert.deepEqual(events, ['+a', '-a', '+b', '-b'])",
      },
      { name: "empty list → []", code: "assert.deepEqual(await runInSequence([]), [])" },
    ],
    hints: [
      "`for…of` with `await` inside runs one at a time.",
      "`forEach(async …)` does **not** wait — that's the classic bug.",
    ],
    solution:
      'const sleep = (ms) => new Promise((r) => setTimeout(r, ms));\n\nasync function runInSequence(tasks) {\n  const results = [];\n  for (const task of tasks) results.push(await task());\n  return results;\n}\n\nconst log = [];\nconst task = (name, ms) => async () => {\n  log.push(`start ${name}`);\n  await sleep(ms);\n  log.push(`end ${name}`);\n  return name;\n};\nrunInSequence([task("a", 20), task("b", 5)]).then((r) => console.log(r, log));\n',
    xp: 35,
  },
  {
    id: "concurrency-limit",
    title: "Map with a concurrency limit",
    difficulty: "hard",
    language: "js",
    prompt:
      "Write `async function mapLimit(items, limit, fn)` that calls `fn(item)` for every item but never has more than `limit` calls running at once. Resolve with the results in **input order**.",
    starterCode:
      "const sleep = (ms) => new Promise((r) => setTimeout(r, ms));\n\nasync function mapLimit(items, limit, fn) {\n  // your code\n}\n\nmapLimit([30, 10, 20, 5], 2, async (ms) => {\n  await sleep(ms);\n  return ms * 2;\n}).then(console.log);\n",
    tests: [
      {
        name: "keeps input order",
        code: "assert.deepEqual(await mapLimit([20, 5, 10], 2, async (ms) => { await sleep(ms); return ms; }), [20, 5, 10])",
      },
      {
        name: "respects the limit",
        code: "let active = 0, peak = 0; await mapLimit([1, 2, 3, 4, 5, 6], 2, async () => { active++; peak = Math.max(peak, active); await sleep(5); active--; }); assert.equal(peak, 2)",
      },
      {
        name: "runs in parallel up to the limit",
        code: "const t0 = Date.now(); await mapLimit([1, 2, 3, 4], 4, () => sleep(30)); assert.ok(Date.now() - t0 < 90, 'took too long — tasks ran one at a time')",
      },
      { name: "empty list → []", code: "assert.deepEqual(await mapLimit([], 3, async (x) => x), [])", hidden: true },
    ],
    hints: [
      "Start `limit` workers; each worker repeatedly takes the next index until none are left.",
      "A shared `let next = 0` is safe — JavaScript is single-threaded between awaits.",
      "`await Promise.all(workers)` then return the results array.",
    ],
    solution:
      "const sleep = (ms) => new Promise((r) => setTimeout(r, ms));\n\nasync function mapLimit(items, limit, fn) {\n  const results = new Array(items.length);\n  let next = 0;\n  async function worker() {\n    while (next < items.length) {\n      const i = next++;\n      results[i] = await fn(items[i]);\n    }\n  }\n  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));\n  return results;\n}\n\nmapLimit([30, 10, 20, 5], 2, async (ms) => {\n  await sleep(ms);\n  return ms * 2;\n}).then(console.log);\n",
    xp: 50,
  },
];
