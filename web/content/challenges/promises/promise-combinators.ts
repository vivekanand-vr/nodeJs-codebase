import type { Challenge } from "../../../src/lib/content/challenge-types.ts";

const DELAY =
  "const delay = (ms, value, fail = false) =>\n  new Promise((resolve, reject) => setTimeout(() => (fail ? reject(new Error(value)) : resolve(value)), ms));\n";

export const challenges: Challenge[] = [
  {
    id: "first-success",
    title: "Fastest mirror wins",
    difficulty: "easy",
    language: "js",
    prompt:
      "Write `fastest(urls, fetcher)` that calls `fetcher(url)` for every URL **at once** and resolves with the first one that succeeds. If all fail, it should reject. One combinator does exactly this.",
    starterCode: `${DELAY}\nfunction fastest(urls, fetcher) {\n  // your code\n}\n\nconst fetcher = (url) => delay(url.length * 5, url, url.includes("down"));\nfastest(["down.example", "slow-mirror.example", "cdn.io"], fetcher).then(console.log);\n`,
    tests: [
      {
        name: "resolves with the first success",
        code: "assert.equal(await fastest(['aaaa', 'b'], (u) => delay(u.length * 5, u)), 'b')",
      },
      {
        name: "ignores failures",
        code: "assert.equal(await fastest(['x', 'yyy'], (u) => delay(u.length * 5, u, u === 'x')), 'yyy')",
      },
      { name: "rejects when all fail", code: "await assert.rejects(fastest(['a', 'b'], (u) => delay(5, u, true)))" },
    ],
    hints: ["`Promise.any` resolves with the first fulfilled promise.", "Build the promises with `urls.map(fetcher)`."],
    solution: `${DELAY}\nfunction fastest(urls, fetcher) {\n  return Promise.any(urls.map(fetcher));\n}\n\nconst fetcher = (url) => delay(url.length * 5, url, url.includes("down"));\nfastest(["down.example", "slow-mirror.example", "cdn.io"], fetcher).then(console.log);\n`,
    xp: 20,
  },
  {
    id: "with-timeout",
    title: "Add a timeout to any promise",
    difficulty: "medium",
    language: "js",
    prompt:
      'Write `withTimeout(promise, ms)` that settles like `promise`, unless `ms` passes first — then it rejects with an `Error` whose message is `"Timed out after <ms>ms"`.',
    starterCode: `${DELAY}\nfunction withTimeout(promise, ms) {\n  // your code\n}\n\nwithTimeout(delay(50, "slow"), 10).catch((e) => console.log(e.message));\n`,
    tests: [
      { name: "passes through a fast result", code: "assert.equal(await withTimeout(delay(5, 'ok'), 50), 'ok')" },
      {
        name: "rejects when too slow",
        code: "await assert.rejects(withTimeout(delay(50, 'late'), 10), 'Timed out after 10ms')",
      },
      {
        name: "passes through a fast rejection",
        code: "await assert.rejects(withTimeout(delay(5, 'boom', true), 50), 'boom')",
      },
    ],
    hints: [
      "Race the promise against one that rejects after `ms`.",
      "`Promise.race([promise, new Promise((_, reject) => setTimeout(() => reject(new Error(…)), ms))])`",
    ],
    solution: `${DELAY}\nfunction withTimeout(promise, ms) {\n  const timeout = new Promise((_, reject) => setTimeout(() => reject(new Error(\`Timed out after \${ms}ms\`)), ms));\n  return Promise.race([promise, timeout]);\n}\n\nwithTimeout(delay(50, "slow"), 10).catch((e) => console.log(e.message));\n`,
    xp: 35,
  },
  {
    id: "promise-all",
    title: "Implement Promise.all",
    difficulty: "hard",
    language: "js",
    prompt:
      "Write `promiseAll(items)` that works like `Promise.all`: it resolves with an array of results **in input order** once everything has fulfilled, and rejects as soon as one rejects. Items may be plain values. An empty array resolves to `[]`.",
    starterCode: `${DELAY}\nfunction promiseAll(items) {\n  // your code — don't use Promise.all\n}\n\npromiseAll([delay(20, "a"), "b", delay(5, "c")]).then(console.log);\n`,
    tests: [
      {
        name: "keeps input order",
        code: "assert.deepEqual(await promiseAll([delay(20, 'a'), delay(5, 'b')]), ['a', 'b'])",
      },
      { name: "accepts plain values", code: "assert.deepEqual(await promiseAll([1, delay(5, 2)]), [1, 2])" },
      { name: "empty → []", code: "assert.deepEqual(await promiseAll([]), [])" },
      {
        name: "rejects on the first failure",
        code: "await assert.rejects(promiseAll([delay(30, 'a'), delay(5, 'bad', true)]), 'bad')",
      },
      {
        name: "doesn't use Promise.all",
        code: "const real = Promise.all; Promise.all = () => { throw new Error('used Promise.all') }; try { await promiseAll([1]); } finally { Promise.all = real; }",
        hidden: true,
      },
    ],
    hints: [
      "Return `new Promise((resolve, reject) => …)`.",
      "Count how many have finished; store each result at its own index.",
      "Wrap each item with `Promise.resolve(item)` so plain values work.",
    ],
    solution: `${DELAY}\nfunction promiseAll(items) {\n  return new Promise((resolve, reject) => {\n    const results = new Array(items.length);\n    let done = 0;\n    if (items.length === 0) return resolve(results);\n    items.forEach((item, i) => {\n      Promise.resolve(item).then((value) => {\n        results[i] = value;\n        if (++done === items.length) resolve(results);\n      }, reject);\n    });\n  });\n}\n\npromiseAll([delay(20, "a"), "b", delay(5, "c")]).then(console.log);\n`,
    xp: 50,
  },
];
