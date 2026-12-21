import type { Challenge } from "../../../src/lib/content/challenge-types.ts";

const ORDERS = `const orders = [
  { id: 1, customer: "ann", total: 120, status: "paid" },
  { id: 2, customer: "bo", total: 40, status: "refunded" },
  { id: 3, customer: "ann", total: 60, status: "paid" },
  { id: 4, customer: "cy", total: 200, status: "paid" },
];`;

export const challenges: Challenge[] = [
  {
    id: "paid-total",
    title: "Total of paid orders",
    difficulty: "easy",
    language: "js",
    prompt:
      'Write `paidTotal(orders)` that returns the sum of `total` for orders whose `status` is `"paid"`. Use `filter` and `reduce`.',
    starterCode: `${ORDERS}\n\nfunction paidTotal(orders) {\n  // your code\n}\n\nconsole.log(paidTotal(orders)); // 380\n`,
    tests: [
      { name: "sums paid orders", code: "assert.equal(paidTotal(orders), 380)" },
      { name: "empty list → 0", code: "assert.equal(paidTotal([]), 0)" },
      { name: "ignores other statuses", code: "assert.equal(paidTotal([{ total: 5, status: 'refunded' }]), 0)" },
    ],
    hints: ['`orders.filter((o) => o.status === "paid")`', "`.reduce((sum, o) => sum + o.total, 0)`"],
    solution: `${ORDERS}\n\nfunction paidTotal(orders) {\n  return orders.filter((o) => o.status === "paid").reduce((sum, o) => sum + o.total, 0);\n}\n\nconsole.log(paidTotal(orders)); // 380\n`,
    xp: 20,
  },
  {
    id: "group-by",
    title: "Group totals by customer",
    difficulty: "medium",
    language: "js",
    prompt:
      "Write `totalsByCustomer(orders)` returning an object that maps each customer to the sum of their **paid** order totals. Customers with no paid orders don't appear.",
    starterCode: `${ORDERS}\n\nfunction totalsByCustomer(orders) {\n  // your code\n}\n\nconsole.log(totalsByCustomer(orders)); // { ann: 180, cy: 200 }\n`,
    tests: [
      { name: "groups and sums", code: "assert.deepEqual(totalsByCustomer(orders), { ann: 180, cy: 200 })" },
      { name: "empty list → {}", code: "assert.deepEqual(totalsByCustomer([]), {})" },
      {
        name: "doesn't mutate the orders",
        code: "const copy = structuredClone(orders); totalsByCustomer(orders); assert.deepEqual(orders, copy)",
        hidden: true,
      },
    ],
    hints: [
      "Filter paid orders first.",
      "`reduce` into an object: `acc[o.customer] = (acc[o.customer] ?? 0) + o.total`.",
    ],
    solution: `${ORDERS}\n\nfunction totalsByCustomer(orders) {\n  return orders\n    .filter((o) => o.status === "paid")\n    .reduce((acc, o) => {\n      acc[o.customer] = (acc[o.customer] ?? 0) + o.total;\n      return acc;\n    }, {});\n}\n\nconsole.log(totalsByCustomer(orders)); // { ann: 180, cy: 200 }\n`,
    xp: 35,
  },
  {
    id: "my-map",
    title: "Write your own map()",
    difficulty: "hard",
    language: "js",
    prompt:
      "Write `myMap(arr, fn)` that behaves like `arr.map(fn)`: it calls `fn(value, index, array)` for each element and returns a **new** array. Skip holes in sparse arrays like the real `map` does (the result keeps the hole). Don't use `map` itself.",
    starterCode: "function myMap(arr, fn) {\n  // your code\n}\n\nconsole.log(myMap([1, 2, 3], (x) => x * 10));\n",
    tests: [
      { name: "maps values", code: "assert.deepEqual(myMap([1, 2, 3], (x) => x * 2), [2, 4, 6])" },
      {
        name: "passes index and array",
        code: "const a = ['a', 'b']; assert.deepEqual(myMap(a, (v, i, arr) => `${v}${i}${arr.length}`), ['a02', 'b12'])",
      },
      { name: "returns a new array", code: "const a = [1]; assert.notEqual(myMap(a, (x) => x), a)" },
      {
        name: "keeps holes",
        code: "const r = myMap([1, , 3], (x) => x * 2); assert.equal(r.length, 3); assert.equal(1 in r, false); assert.equal(r[2], 6)",
        hidden: true,
      },
      {
        name: "doesn't use Array.prototype.map",
        code: "const real = Array.prototype.map; Array.prototype.map = () => { throw new Error('used map') }; try { myMap([1], (x) => x); } finally { Array.prototype.map = real; }",
        hidden: true,
      },
    ],
    hints: [
      "Create `const out = new Array(arr.length)`.",
      "Loop with an index and skip missing elements with `if (!(i in arr)) continue;`.",
    ],
    solution:
      "function myMap(arr, fn) {\n  const out = new Array(arr.length);\n  for (let i = 0; i < arr.length; i++) {\n    if (!(i in arr)) continue;\n    out[i] = fn(arr[i], i, arr);\n  }\n  return out;\n}\n\nconsole.log(myMap([1, 2, 3], (x) => x * 10));\n",
    xp: 50,
  },
];
