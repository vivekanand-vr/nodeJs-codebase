import { bank } from "./define.ts";

const { lesson, list } = bank("foundations");
export default list;
let q;

q = lesson("getting-started/what-is-javascript");
q.s(
  1,
  "Which of these is provided by the host environment (browser or Node), not by the JavaScript language itself?",
  ["setTimeout", "Array.prototype.map", "Promise", "JSON.parse"],
  "ECMAScript defines arrays, promises and JSON. Timers come from the host.",
);
q.t(
  1,
  "JavaScript in a browser runs your code on a single main thread.",
  true,
  "One call stack executes your code; concurrency comes from the event loop and workers.",
);
q.p(
  2,
  "Match each name with what it is.",
  [
    ["ECMAScript", "The language specification"],
    ["V8", "An engine that runs JavaScript"],
    ["Node.js", "A runtime outside the browser"],
    ["DOM", "A browser API for the page"],
  ],
  "The spec, the engine and the host APIs are three separate layers.",
);

q = lesson("getting-started/strict-mode-and-asi");
q.l(
  2,
  "Which line throws?",
  `
"use strict";
let total = 1;
totl = 2;
console.log(total);`,
  3,
  "Strict mode forbids creating a global by assigning to an undeclared name, so the typo is a ReferenceError.",
);
q.s(
  2,
  "What does `f()` return?",
  ["undefined", "{ ok: true }", "true", "A SyntaxError"],
  "Automatic semicolon insertion adds `;` right after `return`, so the object is never returned.",
  {
    code: `
function f() {
  return
  { ok: true };
}
console.log(f());`,
    prints: "undefined",
  },
);
q.m(
  2,
  "What changes in strict mode?",
  [
    "Assigning to an undeclared variable throws",
    "`this` is undefined in a plain function call",
    "Writing to a read-only property throws",
  ],
  ["`var` becomes block scoped", "`==` stops coercing types"],
  "Strict mode turns silent failures into errors. It does not change scoping rules or operators.",
);

q = lesson("getting-started/console-log");
q.f(
  1,
  "Which method prints an array of objects as a table?",
  `
const users = [{ name: "Ann" }, { name: "Bo" }];
console.___(users);`,
  ["table", "grid", "dir", "group"],
  "`console.table` renders rows and columns.",
);
q.s(
  1,
  "What does this print?",
  ["Hi Ann you are 7", "Hi %s you are %d Ann 7", "Hi Ann you are %d", "%s %d"],
  "`%s` and `%d` are format specifiers filled by the following arguments.",
  { code: `console.log("Hi %s you are %d", "Ann", 7);`, prints: "Hi Ann you are 7" },
);
q.t(
  2,
  "`console.error` stops the script, like `throw`.",
  false,
  "It only writes to the error stream; execution continues.",
);

q = lesson("values-and-types/types");
q.m(
  1,
  "Which of these are primitive types?",
  ["string", "symbol", "bigint"],
  ["array", "function"],
  "The primitives are string, number, bigint, boolean, undefined, symbol and null. Arrays and functions are objects.",
);
q.s(
  2,
  "What does this print?",
  ["1", "2", "undefined", "A TypeError"],
  "Numbers are copied by value, so changing `b` leaves `a` alone.",
  {
    code: `
let a = 1;
let b = a;
b++;
console.log(a);`,
    prints: "1",
  },
);
q.t(
  1,
  "Two variables holding the same object see each other's property changes.",
  true,
  "Objects are assigned by reference: both names point at one object.",
);

q = lesson("values-and-types/typeof");
q.p(
  1,
  "Match each expression with its result.",
  [
    ["typeof null", '"object"'],
    ["typeof []", '"object" (check with Array.isArray)'],
    ["typeof NaN", '"number"'],
    ["typeof function () {}", '"function"'],
  ],
  "`null` reporting `object` is a long-standing bug that can't be fixed.",
);
q.s(
  2,
  "What does this print?",
  ["string", "number", "undefined", "object"],
  'The inner `typeof 1` gives the string "number", and the type of a string is "string".',
  { code: `console.log(typeof typeof 1);`, prints: "string" },
);
q.f(
  2,
  "Make this check true only for arrays.",
  `
const value = [1, 2];
console.log(___);`,
  ["Array.isArray(value)", 'typeof value === "array"', 'typeof value === "Array"', "value instanceof Number"],
  '`typeof` never returns "array".',
  { prints: "true" },
);

q = lesson("values-and-types/numbers-and-math");
q.s(
  1,
  "What does this print?",
  ["false", "true", "0.3", "A TypeError"],
  "Binary floating point makes 0.1 + 0.2 equal 0.30000000000000004.",
  { code: `console.log(0.1 + 0.2 === 0.3);`, prints: "false" },
);
q.f(
  2,
  "Format the price with two decimals.",
  `
const price = 3.14159;
console.log(price.___(2));`,
  ["toFixed", "toPrecision", "round", "toString"],
  "`toFixed(2)` keeps two decimals; `toPrecision(2)` keeps two significant digits.",
  { prints: "3.14" },
);
q.t(
  2,
  "`Number.MAX_SAFE_INTEGER + 2` can be stored exactly as a regular number.",
  false,
  "Above 2^53 − 1 not every integer is representable. Use BigInt.",
);

q = lesson("values-and-types/strings");
q.t(
  1,
  "Strings are immutable: methods like `toUpperCase` return a new string.",
  true,
  "The original string never changes.",
);
q.f(
  1,
  "Which method gives the last three characters?",
  `
const word = "typescript";
console.log(word.___(-3));`,
  ["slice", "substring", "charAt", "indexOf"],
  "`slice` accepts negative indexes; `substring` treats them as 0.",
  { prints: "ipt" },
);
q.s(2, "What does this print?", ["2", "1", "4", "0"], "`length` counts UTF-16 code units, and this emoji needs two.", {
  code: `console.log("\\u{1F600}".length);`,
  prints: "2",
});

q = lesson("variables-and-operators/variables");
q.l(
  1,
  "Which line throws?",
  `
const user = { name: "Ann" };
user.name = "Bo";
user = { name: "Cy" };
console.log(user);`,
  3,
  "`const` prevents reassigning the binding. Mutating the object is allowed.",
);
q.m(
  1,
  "Which statements about `let` are true?",
  ["It is block scoped", "It can be reassigned", "Using it before its declaration throws"],
  ["Redeclaring it in the same scope is allowed", "At top level it becomes a property of the global object"],
  "Those last two are `var` behaviours.",
);
q.s(
  2,
  "What does this print?",
  ["3 3 3", "0 1 2", "2 2 2", "0 0 0"],
  "`var` creates one shared binding, so every callback sees the final value.",
  {
    code: `
const fns = [];
for (var i = 0; i < 3; i++) fns.push(() => i);
console.log(...fns.map((f) => f()));`,
    prints: "3 3 3",
  },
);

q = lesson("variables-and-operators/operators");
q.s(1, "What does this print?", ["512", "64", "72", "18"], "`**` is right-associative: 2 ** (3 ** 2) = 2 ** 9.", {
  code: `console.log(2 ** 3 ** 2);`,
  prints: "512",
});
q.f(
  2,
  "Fall back to 10 only when `count` is null or undefined.",
  `
const pick = (count) => count ___ 10;
console.log(pick(0), pick(null));`,
  ["??", "||", "&&", "!="],
  "`??` keeps 0; `||` would replace any falsy value.",
  { prints: "0 10" },
);
q.s(
  2,
  "What does this print?",
  ["0 2", "1 2", "2 2", "0 1"],
  "`x++` returns the old value, `++x` returns the new one.",
  {
    code: `
let x = 0;
console.log(x++, ++x);`,
    prints: "0 2",
  },
);

q = lesson("variables-and-operators/operator-types");
q.p(
  1,
  "Match each operator with its group.",
  [
    ["===", "Comparison"],
    ["&&", "Logical"],
    ["+=", "Assignment"],
    ["typeof", "Unary"],
  ],
  "`typeof` takes a single operand.",
);
q.s(1, "What does this print?", ["odd", "even", "true", "1"], "7 % 2 is 1, which is truthy.", {
  code: `console.log(7 % 2 ? "odd" : "even");`,
  prints: "odd",
});
q.t(
  2,
  "The right side of `&&` is evaluated even when the left side is falsy.",
  false,
  "Logical operators short-circuit.",
);

q = lesson("control-flow/conditionals");
q.m(
  1,
  "Which values are falsy?",
  ["0", '""', "NaN"],
  ["[]", '"false"'],
  'Only false, 0, -0, 0n, "", null, undefined and NaN are falsy.',
);
q.s(
  2,
  "What does this print?",
  ["B C", "B", "A B C", "C"],
  "Without `break`, execution falls through to the next case.",
  {
    code: `
const out = [];
switch (2) {
  case 1: out.push("A");
  case 2: out.push("B");
  case 3: out.push("C");
}
console.log(out.join(" "));`,
    prints: "B C",
  },
);
q.t(2, "`switch` compares cases using strict equality.", true, '`case "1"` does not match the number 1.');

q = lesson("control-flow/loops");
q.f(
  1,
  "Loop over the values of an array.",
  `
const out = [];
for (const item ___ ["a", "b"]) out.push(item);
console.log(out.join());`,
  ["of", "in", "from", "on"],
  "`for…of` yields values; `for…in` yields keys.",
  { prints: "a,b" },
);
q.s(2, "What does this print?", ["0 1 3", "0 1 2 3", "0 1", "1 3"], "`continue` skips 2 and `break` stops at 4.", {
  code: `
const out = [];
for (let i = 0; i < 10; i++) {
  if (i === 2) continue;
  if (i === 4) break;
  out.push(i);
}
console.log(out.join(" "));`,
  prints: "0 1 3",
});
q.t(1, "A `do…while` loop always runs its body at least once.", true, "The condition is checked after the body.");

q = lesson("functions-1/functions");
q.s(
  1,
  "What does a function without a `return` statement give back?",
  ["undefined", "null", "0", "false"],
  "The default return value is undefined.",
);
q.f(
  2,
  "Collect all arguments into an array.",
  `
function count(___args) {
  return args.length;
}
console.log(count(1, 2, 3));`,
  ["...", "*", "&", "@"],
  "Rest parameters use `...`.",
  { prints: "3" },
);
q.s(
  2,
  "What does this print?",
  ["5 1", "undefined 1", "5 undefined", "NaN 1"],
  "Default values apply only when the argument is undefined; null passes through and counts as 0 in `+`.",
  {
    code: `
const add = (a, b = 5) => a + b;
console.log(add(0), add(1, null));`,
    prints: "5 1",
  },
);

q = lesson("data-structures-1/arrays-basics");
q.m(
  1,
  "Which methods change the array they are called on?",
  ["push", "splice", "sort"],
  ["slice", "concat"],
  "`slice` and `concat` return new arrays.",
);
q.s(
  2,
  "What does this print?",
  ["[ 1, 10, 2 ]", "[ 1, 2, 10 ]", "[ 10, 2, 1 ]", "[ 2, 10, 1 ]"],
  "The default sort compares string forms.",
  { code: `console.log([10, 2, 1].sort());`, prints: "[ 1, 10, 2 ]" },
);
q.f(
  1,
  "Get the last element.",
  `
const list = [4, 5, 6];
console.log(list.___(-1));`,
  ["at", "get", "slice", "item"],
  "`at(-1)` returns the element; `slice(-1)` returns an array.",
  { prints: "6" },
);

q = lesson("data-structures-1/objects-basics");
q.f(
  1,
  "Read the property whose name is in `key`.",
  `
const user = { name: "Ann" };
const key = "name";
console.log(user___);`,
  ["[key]", ".key", '["key"]', "(key)"],
  "Bracket notation evaluates the expression; dot notation uses the literal name.",
  { prints: "Ann" },
);
q.s(
  2,
  "What does this print?",
  ["false", "true", "undefined", "A TypeError"],
  "Two object literals are two different objects.",
  { code: `console.log({ a: 1 } === { a: 1 });`, prints: "false" },
);
q.p(
  2,
  "Match each call with what it returns.",
  [
    ["Object.keys(o)", "Property names"],
    ["Object.values(o)", "Property values"],
    ["Object.entries(o)", "[key, value] pairs"],
    ["Object.fromEntries(p)", "An object built from pairs"],
  ],
  "All consider own enumerable string keys.",
);

q = lesson("data-structures-1/destructuring-spread-rest");
q.s(
  1,
  "What does this print?",
  ["1 3", "1 2", "1 [2, 3]", "undefined 3"],
  "An empty slot in the pattern skips an element.",
  {
    code: `
const [first, , third] = [1, 2, 3];
console.log(first, third);`,
    prints: "1 3",
  },
);
q.f(
  2,
  "Rename `id` to `userId` while destructuring.",
  `
const { id___userId } = { id: 7 };
console.log(userId);`,
  [": ", " = ", " as ", " -> "],
  "`{ id: userId }` reads `id` into a variable named `userId`.",
  { prints: "7" },
);
q.t(2, "`{ ...obj }` makes a deep copy.", false, "Spread copies one level; nested objects are shared.");

q = lesson("errors-json-dates-regex/error-handling");
q.s(
  2,
  "What does this print?",
  ["finally", "try", "catch", "try finally"],
  "A `return` in `finally` overrides the one in `try`.",
  {
    code: `
function f() {
  try {
    return "try";
  } finally {
    return "finally";
  }
}
console.log(f());`,
    prints: "finally",
  },
);
q.f(
  1,
  "Attach the original error as the cause.",
  `
try {
  try { JSON.parse("{"); }
  catch (err) { throw new Error("bad config", { ___: err }); }
} catch (e) {
  console.log(e.cause.name);
}`,
  ["cause", "inner", "reason", "source"],
  "The `cause` option keeps the original error for debugging.",
  { prints: "SyntaxError" },
);
q.t(
  2,
  "A `try/catch` around `setTimeout` catches errors thrown inside the callback.",
  false,
  "The callback runs later, after the `try` block has finished.",
);

q = lesson("errors-json-dates-regex/json");
q.s(
  1,
  "What does this print?",
  ['{"a":1}', '{"a":1,"b":undefined,"c":null}', '{"a":1,"b":null}', "A TypeError"],
  "Functions and undefined values are dropped from objects.",
  { code: `console.log(JSON.stringify({ a: 1, b: undefined, c: () => 1 }));`, prints: '{"a":1}' },
);
q.m(
  2,
  "Which of these make `JSON.parse` throw?",
  ["\"{'a': 1}\"", '"[1, 2,]"'],
  ['"null"', '"123"'],
  "JSON requires double quotes and forbids trailing commas. Bare values like null are valid.",
);
q.f(
  2,
  "Pretty-print with two spaces.",
  `
console.log(JSON.stringify([1], null, ___));`,
  ["2", '"two"', "true", "0"],
  "The third argument is the indentation.",
  { prints: "[\n  1\n]" },
);

q = lesson("errors-json-dates-regex/dates-and-intl");
q.s(1, "What does this print?", ["1", "2", "0", "February"], "Months are zero-based: 1 is February.", {
  code: `console.log(new Date(2024, 1, 1).getMonth());`,
  prints: "1",
});
q.f(
  2,
  "Format a number as US dollars.",
  `
const f = new Intl.NumberFormat("en-US", { style: "___", currency: "USD" });
console.log(f.format(5));`,
  ["currency", "money", "price", "decimal"],
  '`style: "currency"` needs a `currency` code.',
  { prints: "$5.00" },
);
q.t(2, "`new Date(2024, 0, 32)` is an invalid date.", false, "Out-of-range parts roll over: this is 1 February.");

q = lesson("errors-json-dates-regex/regular-expressions");
q.p(
  1,
  "Match each token with its meaning.",
  [
    ["\\d", "A digit"],
    ["\\s", "Whitespace"],
    ["+", "One or more"],
    ["^", "Start of the input"],
  ],
  "These are the building blocks of most patterns.",
);
q.f(
  2,
  "Replace every `a`, not just the first.",
  `
console.log("banana".replace(/a/___, "o"));`,
  ["g", "i", "m", "y"],
  "The `g` flag matches globally.",
  { prints: "bonono" },
);
q.s(
  3,
  "What does this print?",
  ["true false", "true true", "false false", "false true"],
  "A global regex remembers `lastIndex`, so the second `test` starts after the first match.",
  {
    code: `
const re = /a/g;
console.log(re.test("a"), re.test("a"));`,
    prints: "true false",
  },
);

/* ── Phase 6: more output questions (appended so earlier ids stay put) ── */

q = lesson("getting-started/what-is-javascript");
q.s(1, "What does this print?", ["object", "undefined", "window"], "`globalThis` is the global object in every host.", {
  code: "console.log(typeof globalThis);",
  prints: "object",
});
q.s(
  2,
  "What does this print?",
  ["A\nC\nB", "A\nB\nC", "B\nA\nC"],
  "A microtask runs after the current code finishes.",
  { code: 'console.log("A");\nqueueMicrotask(() => console.log("B"));\nconsole.log("C");', prints: "A\nC\nB" },
);

q = lesson("getting-started/strict-mode-and-asi");
q.s(2, "What does this print?", ["3", "1", "12"], "A line starting with `+` continues the previous statement.", {
  code: "const a = 1\nconst b = a\n+ 2\nconsole.log(b)",
  prints: "3",
});
q.s(2, "What does this print?", ["undefined", "null", "{}"], "In strict mode a plain call has no `this`.", {
  code: '"use strict";\nfunction f() { return this; }\nconsole.log(f());',
  prints: "undefined",
});

q = lesson("getting-started/console-log");
q.s(1, "What does this print?", ["a 1 true", "a1true", "a,1,true"], "Arguments are separated by spaces.", {
  code: 'console.log("a", 1, true);',
  prints: "a 1 true",
});
q.s(
  2,
  "What does this print?",
  ["2 %d items 3", "3 items", "2 3 items"],
  "Format specifiers are only read from the first argument.",
  { code: 'console.log("%o".length, "%d items", 3);', prints: "2 %d items 3" },
);

q = lesson("values-and-types/types");
q.s(2, "What does this print?", ["1", "2", "undefined"], "Reassigning `b` does not touch the object `a` points to.", {
  code: "let a = { n: 1 };\nlet b = a;\nb = { n: 2 };\nconsole.log(a.n);",
  prints: "1",
});
q.s(1, "What does this print?", ["undefined", "null", "0"], "A declared but unassigned variable holds undefined.", {
  code: "let x;\nconsole.log(x);",
  prints: "undefined",
});

q = lesson("values-and-types/typeof");
q.s(1, "What does this print?", ["bigint", "number", "object"], "BigInt is its own type.", {
  code: "console.log(typeof 1n);",
  prints: "bigint",
});
q.s(
  2,
  "What does this print?",
  ["object object", "date regexp", "function object"],
  "Both are ordinary objects to `typeof`.",
  { code: "console.log(typeof new Date(), typeof /a/);", prints: "object object" },
);

q = lesson("values-and-types/numbers-and-math");
q.s(2, "What does this print?", ["-2 -2", "-3 -2", "-3 -3"], "`Math.round` rounds halves toward +Infinity.", {
  code: "console.log(Math.round(-2.5), Math.trunc(-2.5));",
  prints: "-2 -2",
});
q.s(
  2,
  "What does this print?",
  ["Infinity -Infinity", "NaN NaN", "0 0"],
  "Dividing by zero gives an infinity, not an error.",
  { code: "console.log(1 / 0, -1 / 0);", prints: "Infinity -Infinity" },
);

q = lesson("values-and-types/strings");
q.s(1, "What does this print?", ["--abc", "abc--", "-abc-"], "`padStart` pads to a total length.", {
  code: 'console.log("abc".padStart(5, "-"));',
  prints: "--abc",
});
q.s(2, "What does this print?", ["hello", "Jello", "undefined"], "Strings cannot be changed in place.", {
  code: 'const s = "hello";\ns[0] = "J";\nconsole.log(s);',
  prints: "hello",
});

q = lesson("variables-and-operators/variables");
q.s(2, "What does this print?", ["2", "1", "3"], "`const` fixes the binding, not the contents.", {
  code: "const list = [1];\nlist.push(2);\nconsole.log(list.length);",
  prints: "2",
});
q.s(1, "What does this print?", ["2", "1", "undefined"], "`var` allows redeclaration.", {
  code: "var a = 1;\nvar a = 2;\nconsole.log(a);",
  prints: "2",
});

q = lesson("variables-and-operators/operators");
q.s(2, "What does this print?", ["-1", "1", "2"], "The remainder takes the sign of the left operand.", {
  code: "console.log(-7 % 3);",
  prints: "-1",
});
q.s(2, "What does this print?", ["5 7", "null 0", "5 0"], "`??=` assigns on nullish, `||=` on falsy.", {
  code: "let a = null;\na ??= 5;\nlet b = 0;\nb ||= 7;\nconsole.log(a, b);",
  prints: "5 7",
});

q = lesson("variables-and-operators/operator-types");
q.s(2, "What does this print?", ["false", "true", "1"], "`3 > 2` is true, and `true > 1` is false.", {
  code: "console.log(3 > 2 > 1);",
  prints: "false",
});
q.s(1, "What does this print?", ["1 2", "true true", "2 1"], "Logical operators return one of their operands.", {
  code: "console.log(1 || 2, 1 && 2);",
  prints: "1 2",
});

q = lesson("control-flow/conditionals");
q.s(1, "What does this print?", ["no", "yes", "0"], "0 is falsy.", {
  code: 'const n = 0;\nconsole.log(n ? "yes" : "no");',
  prints: "no",
});
q.s(2, "What does this print?", ["A", "B", "A\nB"], "Only the first matching branch runs.", {
  code: 'let x = 5;\nif (x > 3) console.log("A");\nelse if (x > 4) console.log("B");',
  prints: "A",
});

q = lesson("control-flow/loops");
q.s(1, "What does this print?", ["3", "2", "4"], "The loop stops once the condition is false.", {
  code: "let n = 0;\nwhile (n < 3) n++;\nconsole.log(n);",
  prints: "3",
});
q.s(2, "What does this print?", ["0,1", "a,b", "1,2"], "`for…in` walks keys.", {
  code: 'const out = [];\nfor (const k in ["a", "b"]) out.push(k);\nconsole.log(out.join());',
  prints: "0,1",
});

q = lesson("functions-1/functions");
q.s(2, "What does this print?", ["6", "3", "NaN"], "A default may use earlier parameters.", {
  code: "function f(a, a2 = a * 2) { return a2; }\nconsole.log(f(3));",
  prints: "6",
});
q.s(2, "What does this print?", ["24", "10", "4"], "Recursion multiplies 4 × 3 × 2 × 1.", {
  code: "const fact = (n) => (n <= 1 ? 1 : n * fact(n - 1));\nconsole.log(fact(4));",
  prints: "24",
});

q = lesson("data-structures-1/arrays-basics");
q.s(
  1,
  "What does this print?",
  ["1,3 2", "1,2 3", "2,3 1"],
  "`splice` removes in place and returns the removed items.",
  {
    code: "const a = [1, 2, 3];\nconst removed = a.splice(1, 1);\nconsole.log(a.join(), removed.join());",
    prints: "1,3 2",
  },
);
q.s(2, "What does this print?", ["-1 true", "0 true", "-1 false"], "`indexOf` returns -1 when missing.", {
  code: "console.log([1, 2, 3].indexOf(4), [1, 2, 3].includes(2));",
  prints: "-1 true",
});

q = lesson("data-structures-1/objects-basics");
q.s(
  2,
  "What does this print?",
  ["1,2,b,a", "b,a,2,1", "1,2,a,b"],
  "Integer keys come first in order, then strings as added.",
  { code: "const o = { b: 1, a: 2, 2: 3, 1: 4 };\nconsole.log(Object.keys(o).join());", prints: "1,2,b,a" },
);
q.s(1, "What does this print?", ["false", "true", "undefined"], "`delete` removes the property itself.", {
  code: 'const o = { a: 1 };\ndelete o.a;\nconsole.log("a" in o);',
  prints: "false",
});

q = lesson("data-structures-1/destructuring-spread-rest");
q.s(2, "What does this print?", ["2 1", "1 2", "2 2"], "Array destructuring swaps without a temporary.", {
  code: "let a = 1, b = 2;\n[a, b] = [b, a];\nconsole.log(a, b);",
  prints: "2 1",
});
q.s(2, "What does this print?", ["b,c", "a,b,c", "2,3"], "Rest collects what was not named.", {
  code: "const { a, ...rest } = { a: 1, b: 2, c: 3 };\nconsole.log(Object.keys(rest).join());",
  prints: "b,c",
});

q = lesson("errors-json-dates-regex/error-handling");
q.s(2, "What does this print?", ["string", "object", "error"], "Any value can be thrown, not only errors.", {
  code: 'try {\n  throw "oops";\n} catch (e) {\n  console.log(typeof e);\n}',
  prints: "string",
});
q.s(1, "What does this print?", ["true", "false", "undefined"], "Built-in errors inherit from `Error`.", {
  code: 'console.log(new TypeError("x") instanceof Error);',
  prints: "true",
});

q = lesson("errors-json-dates-regex/json");
q.s(
  2,
  "What does this print?",
  ["[null,null,null]", "[]", "[undefined,null]"],
  "Inside arrays unsupported values become null.",
  { code: "console.log(JSON.stringify([undefined, () => 1, NaN]));", prints: "[null,null,null]" },
);
q.s(2, "What does this print?", ["string", "object", "number"], "Dates serialise to ISO strings and stay strings.", {
  code: "console.log(typeof JSON.parse(JSON.stringify({ d: new Date(0) })).d);",
  prints: "string",
});

q = lesson("errors-json-dates-regex/dates-and-intl");
q.s(2, "What does this print?", ["6", "9", "5"], "`getUTCDay` is the weekday, Sunday being 0.", {
  code: 'console.log(new Date("2024-03-09T00:00:00Z").getUTCDay());',
  prints: "6",
});
q.s(
  2,
  "What does this print?",
  ["1,234,567.891", "1234567.891", "1,234,567.89"],
  "Grouping is added and up to three decimals kept.",
  { code: 'console.log(new Intl.NumberFormat("en-US").format(1234567.891));', prints: "1,234,567.891" },
);

q = lesson("errors-json-dates-regex/regular-expressions");
q.s(2, "What does this print?", ["03", "2024", "2024-03"], "Index 2 is the second group.", {
  code: 'console.log("2024-03".match(/(\\d+)-(\\d+)/)[2]);',
  prints: "03",
});
q.s(3, "What does this print?", ["<a>", "<a><b>", "<b>"], "`+?` is lazy and stops at the first `>`.", {
  code: 'console.log("<a><b>".match(/<.+?>/)[0]);',
  prints: "<a>",
});
