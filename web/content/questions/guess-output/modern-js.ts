import { bank } from "./define.ts";

const { q, list } = bank("modern-js", "modern");

q(
  1,
  `const { a, b = 5 } = { a: 1 };
console.log(a, b);`,
  "1 5",
  ["1 undefined", "undefined 5", "1 1"],
  "A default in destructuring is used only when the property is `undefined`.",
);

q(
  1,
  `const [x, , z] = [1, 2, 3];
console.log(x, z);`,
  "1 3",
  ["1 2", "2 3", "1 undefined"],
  "An empty slot skips an item, so `z` gets the third value.",
);

q(
  1,
  `const user = { profile: null };
console.log(user.profile?.name, user.settings?.theme);`,
  "undefined undefined",
  ["TypeError", "null undefined", "undefined null"],
  "Optional chaining stops at `null` or `undefined` and returns `undefined` instead of throwing.",
);

q(
  1,
  `console.log(0 ?? "d", 0 || "d", null ?? "d");`,
  "0 d d",
  ["d d d", "0 0 d", "0 d null"],
  "`??` only replaces `null` and `undefined`, while `||` replaces every falsy value, including `0`.",
);

q(
  1,
  `const add = (a, b = 10) => a + b;
console.log(add(1), add(1, undefined), add(1, null));`,
  "11 11 1",
  ["11 NaN 1", "NaN 11 1", "11 11 NaN"],
  "A default parameter applies for `undefined`, but `null` is a real value, and `1 + null` is `1`.",
);

q(
  2,
  `const [a, ...rest] = "hey";
console.log(a, rest);`,
  "h [ 'e', 'y' ]",
  ["hey []", "h 'ey'", "h [ 'ey' ]"],
  "Strings are iterable, so array destructuring works on them and `rest` collects the remaining characters.",
);

q(
  2,
  `function f({ a = 1, b } = {}, ...others) {
  return [a, b, others.length];
}
console.log(f(), f({ b: 2 }, "x", "y"));`,
  "[ 1, undefined, 0 ] [ 1, 2, 2 ]",
  ["[ 1, undefined, 0 ] [ undefined, 2, 2 ]", "TypeError", "[ 1, undefined, 1 ] [ 1, 2, 3 ]"],
  "The `= {}` default lets the function run with no argument, and the `...others` rest parameter collects the extra arguments.",
);

q(
  2,
  `const o = { a: 1, b: 2, c: 3 };
const { a, ...others } = o;
console.log(a, others);`,
  "1 { b: 2, c: 3 }",
  ["1 [ 2, 3 ]", "1 { a: 1, b: 2, c: 3 }", "1 { c: 3 }"],
  "Object rest collects every property that was not picked out by name.",
);

q(
  2,
  `let a = 1, b = 2;
[a, b] = [b, a];
console.log(a, b);`,
  "2 1",
  ["1 2", "2 2", "1 1"],
  "Array destructuring assignment can swap two variables without a temporary one.",
);

q(
  2,
  `const tag = (s, ...v) => s.raw.join("|") + v.join();
console.log(tag\`a\${1}b\${2}c\`);`,
  "a|b|c1,2",
  ["a1b2c", "a|b|c", "abc1,2"],
  "A tagged template receives the string parts and the values separately. `raw` is the array of raw string parts.",
);

q(
  2,
  `const s = new Set([1, 2, 2, 3, 3]);
console.log(s.size, [...s], s.has("1"));`,
  "3 [ 1, 2, 3 ] false",
  ["5 [ 1, 2, 2, 3, 3 ] false", "3 [ 1, 2, 3 ] true", "3 [ 3, 2, 1 ] false"],
  'A `Set` keeps unique values in insertion order and compares with strict equality, so `"1"` is not `1`.',
);

q(
  3,
  `const o = { a: { b: null } };
console.log(o.a.b?.c.d, o.a?.["b"], o.x?.y.z);`,
  "undefined null undefined",
  ["TypeError", "undefined undefined undefined", "undefined null TypeError"],
  "Optional chaining short-circuits the whole rest of the chain. `.c.d` is never evaluated when `b` is null.",
);

q(
  3,
  `let n = null;
n ??= 5;
let m = 0;
m ||= 7;
let k = 1;
k &&= 9;
console.log(n, m, k);`,
  "5 7 9",
  ["5 0 1", "null 7 9", "5 7 1"],
  "Logical assignment only assigns when needed: `??=` for null/undefined, `||=` for falsy values, and `&&=` for truthy ones.",
);

q(
  3,
  `const wm = new WeakMap();
const k = {};
wm.set(k, 1);
console.log(wm.get(k), wm.has({}), typeof wm.size);`,
  "1 false undefined",
  ["1 true number", "undefined false undefined", "1 false number"],
  "A `WeakMap` is keyed by object identity and has no `size` or iteration, so `wm.size` is `undefined`.",
);

q(
  3,
  `const id = Symbol("id");
console.log(Symbol("id") === id, id.toString(), id.description, Symbol.for("a") === Symbol.for("a"));`,
  "false Symbol(id) id true",
  ["true Symbol(id) id true", "false id id true", "false Symbol(id) id false"],
  "Every `Symbol()` is unique. `Symbol.for` returns the same symbol for the same key from a shared registry.",
);

/* ── Phase 6 ── */

q(
  1,
  'const u = null;\nconsole.log(u?.name, u ?? "anon");',
  "undefined anon",
  ["null anon", "undefined null", "null null"],
  "Optional chaining gives undefined; `??` replaces null.",
);
q(
  1,
  "const [a, b = 2] = [1];\nconsole.log(a, b);",
  "1 2",
  ["1 undefined", "2 1", "1 null"],
  "The default fills a missing element.",
);
q(
  2,
  "const f = ({ a = 1, b } = {}) => `${a},${b}`;\nconsole.log(f(), f({ a: null }));",
  "1,undefined null,undefined",
  ["1,undefined 1,undefined", "undefined,undefined null,undefined", "1, null,"],
  "Defaults apply only for undefined.",
);
q(
  2,
  "console.log([1, 2, 3].toSorted((a, b) => b - a).at(-1), 1_000_000 / 1e3);",
  "1 1000",
  ["3 1000", "1 1_000", "undefined 1000"],
  "`at(-1)` is the last item; `_` only aids reading.",
);
q(
  3,
  "let n = 0;\nconst o = { a: 0 };\no.a ||= ++n;\no.a &&= ++n;\no.b ??= ++n;\nconsole.log(o.a, o.b, n);",
  "2 3 3",
  ["1 2 2", "0 1 1", "2 2 3"],
  "Each logical assignment evaluates its right side only when it assigns.",
);

export default list;
