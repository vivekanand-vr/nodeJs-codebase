import { bank } from "./define.ts";

const { lesson, list } = bank("under-the-hood");
export default list;
let q;

q = lesson("coercion/coercion-basics");
q.s(1, "What does this print?", ["12", "3", "NaN", "A TypeError"], "With a string operand, `+` concatenates.", {
  code: `console.log(1 + "2");`,
  prints: "12",
});
q.s(
  2,
  "What does this print?",
  ["3 51", "8 6", "2 51", "3 6"],
  "`-` always converts to numbers; `+` with a string concatenates.",
  { code: `console.log("5" - 2, "5" + 1);`, prints: "3 51" },
);
q.t(
  1,
  "Explicit coercion means converting with something like `Number(x)` or `String(x)`.",
  true,
  "Implicit coercion is what operators do on their own.",
);

q = lesson("coercion/coercion-to-number");
q.p(
  2,
  "Match each expression with its result.",
  [
    ['Number("")', "0"],
    ["Number(undefined)", "NaN"],
    ["Number(true)", "1"],
    ['Number("7px")', "NaN (parseInt gives 7)"],
  ],
  "Empty strings and null become 0, undefined becomes NaN.",
);
q.s(2, "What does this print?", ["0 NaN", "0 0", "NaN NaN", "NaN 0"], "`null` converts to 0, `undefined` to NaN.", {
  code: `console.log(+null, +undefined);`,
  prints: "0 NaN",
});
q.f(
  1,
  "Read the leading integer from the text.",
  `
console.log(___("42px", 10));`,
  ["parseInt", "Number", "Math.round", "Boolean"],
  "`parseInt` stops at the first invalid character; `Number` rejects the whole string.",
  { prints: "42" },
);

q = lesson("coercion/coercion-to-string");
q.s(
  1,
  "What does this print?",
  ["[object Object]", "{}", "undefined", "A TypeError"],
  "The default `toString` of plain objects returns that tag.",
  { code: `console.log(String({}));`, prints: "[object Object]" },
);
q.s(
  2,
  "What does this print?",
  ["1,2,3", "[1,2,3]", "123", "6"],
  "Arrays convert by joining their items with commas.",
  { code: `console.log("" + [1, [2, 3]]);`, prints: "1,2,3" },
);
q.t(
  2,
  '`"" + Symbol("x")` throws a TypeError.',
  true,
  "Symbols refuse implicit string conversion; `String(sym)` works.",
);

q = lesson("coercion/coercion-to-primitive");
q.f(
  2,
  "Make the object behave as the number 10.",
  `
const money = { ___() { return 10; } };
console.log(money * 2);`,
  ["valueOf", "toNumber", "value", "toJSON"],
  "Numeric conversion calls `valueOf` first.",
  { prints: "20" },
);
q.s(
  3,
  "What does this print?",
  ["total: 5 6", "total: [object Object] 6", "total: 5 five1", "total: five 6"],
  "A template literal uses the string hint (`toString`); `+ 1` uses the default hint (`valueOf`).",
  {
    code: `
const x = { valueOf: () => 5, toString: () => "five" };
console.log("total:", x + 0, x + 1);`,
    prints: "total: 5 6",
  },
);
q.t(
  3,
  "`Symbol.toPrimitive`, when present, takes priority over `valueOf` and `toString`.",
  true,
  "It receives the hint and decides the result.",
);

q = lesson("coercion/coercion-to-boolean");
q.s(
  2,
  "What does this print?",
  ["true true false", "false false false", "true false false", "false true false"],
  "Every object, including an empty array, is truthy.",
  { code: `console.log(!![], !!{}, !!"");`, prints: "true true false" },
);
q.f(
  1,
  "Turn a value into a boolean.",
  `
console.log(___"hello");`,
  ["!!", "!", "+", "~"],
  "A double negation converts without flipping.",
  { prints: "true" },
);
q.m(
  2,
  "Which of these are truthy?",
  ['"0"', "new Boolean(false)", "-1"],
  ["-0", "0n"],
  "Any non-empty string and any object are truthy.",
);

q = lesson("equality/equality-comparisions");
q.s(
  2,
  "What does this print?",
  ["true false", "true true", "false false", "false true"],
  "`==` has a special rule: null equals only undefined.",
  { code: `console.log(null == undefined, null == 0);`, prints: "true false" },
);
q.m(
  2,
  "Which expressions are true?",
  ['"1" == 1', "0 == false", "Object.is(NaN, NaN)"],
  ["NaN === NaN", '"1" === 1'],
  "`===` never coerces, and NaN equals nothing under it.",
);
q.s(
  3,
  "What does this print?",
  ["true", "false", "A TypeError", "undefined"],
  "`![]` is false, then both sides convert to 0.",
  { code: `console.log([] == ![]);`, prints: "true" },
);

q = lesson("equality/is-nan");
q.f(
  2,
  "Check for NaN without coercing the value.",
  `
const check = ___;
console.log(check("abc"), check(NaN));`,
  ["Number.isNaN", "isNaN", "Number.isFinite", "Number"],
  'The global `isNaN` converts its argument first, so "abc" counts as NaN.',
  { prints: "false true" },
);
q.t(1, "`NaN` is the only JavaScript value that is not equal to itself.", true, "That is why `x !== x` detects it.");
q.s(
  2,
  "What does this print?",
  ["false true", "true true", "false false", "true false"],
  "`indexOf` uses strict equality; `includes` treats NaN as equal to NaN.",
  {
    code: `
const list = [NaN];
console.log(list.indexOf(NaN) !== -1, list.includes(NaN));`,
    prints: "false true",
  },
);

q = lesson("equality/boxing");
q.s(
  2,
  "What does this print?",
  ["undefined", "1", "A TypeError", "null"],
  "The property is set on a temporary wrapper that is thrown away.",
  {
    code: `
const s = "hi";
s.count = 1;
console.log(s.count);`,
    prints: "undefined",
  },
);
q.s(
  2,
  "What does this print?",
  ["string object", "string string", "object object", "object string"],
  "`new String` creates a wrapper object.",
  { code: `console.log(typeof "a", typeof new String("a"));`, prints: "string object" },
);
q.t(
  2,
  'Calling `"abc".toUpperCase()` works because the primitive is temporarily boxed.',
  true,
  "The engine looks the method up on String.prototype.",
);

q = lesson("scope/global-scope");
q.s(
  2,
  "In a browser script, which declaration also creates a property on `window`?",
  ["var a = 1", "let a = 1", "const a = 1", "class A {}"],
  "Only `var` and function declarations attach to the global object.",
);
q.f(
  1,
  "Which name refers to the global object in every environment?",
  `
console.log(typeof ___.setTimeout);`,
  ["globalThis", "window", "document", "process"],
  "`globalThis` works in browsers, Node and workers.",
  { prints: "function" },
);
q.t(1, "Too many globals risk name clashes between scripts.", true, "Modules give each file its own scope.");

q = lesson("scope/function-scope");
q.s(
  1,
  "What does this print?",
  ["1", "undefined", "A ReferenceError", "null"],
  "`var` is scoped to the function, not the block.",
  {
    code: `
function f() {
  if (true) { var x = 1; }
  return x;
}
console.log(f());`,
    prints: "1",
  },
);
q.l(
  1,
  "Which line throws?",
  `
function f() {
  const secret = 42;
}
f();
console.log(secret);`,
  5,
  "`secret` only exists inside `f`.",
);
q.t(1, "Parameters are local variables of their function.", true, "They are not visible outside it.");

q = lesson("scope/block-scope");
q.l(
  2,
  "Which line throws?",
  `
if (true) {
  var a = 1;
  let b = 2;
}
console.log(a);
console.log(b);`,
  6,
  "`let` stays inside the block; `var` leaks out of it.",
);
q.s(
  1,
  "What does this print?",
  ["2 1", "2 2", "1 1", "A SyntaxError"],
  "The inner `let` shadows the outer one only inside the block.",
  {
    code: `
let x = 1;
const out = [];
{
  let x = 2;
  out.push(x);
}
out.push(x);
console.log(out.join(" "));`,
    prints: "2 1",
  },
);
q.m(1, "Which declarations are block scoped?", ["let", "const", "class"], ["var"], "`var` ignores blocks.");

q = lesson("scope/variable-scoping");
q.s(
  2,
  "What does this print?",
  ["2", "1", "undefined", "A ReferenceError"],
  "Without a new declaration, the assignment updates the outer variable.",
  {
    code: `
let n = 1;
function f() { n = 2; }
f();
console.log(n);`,
    prints: "2",
  },
);
q.t(
  2,
  "An inner variable with the same name as an outer one hides (shadows) it.",
  true,
  "Lookup stops at the first match.",
);
q.s(
  2,
  "What does this print?",
  ["undefined", "1", "A ReferenceError", "null"],
  "The local `var` is hoisted and shadows the outer one before its assignment.",
  {
    code: `
var v = 1;
function f() {
  const seen = v;
  var v = 2;
  return seen;
}
console.log(f());`,
    prints: "undefined",
  },
);

q = lesson("scope/lexical-scoping");
q.s(
  2,
  "What does this print?",
  ["global", "local", "undefined", "A ReferenceError"],
  "A function sees the scope where it was written, not where it is called.",
  {
    code: `
const name = "global";
function show() { return name; }
function run() {
  const name = "local";
  return show();
}
console.log(run());`,
    prints: "global",
  },
);
q.t(1, "Lexical scope is decided by where code is written.", true, "That is what makes closures predictable.");
q.f(
  2,
  "Make `inner` read the variable of `outer`.",
  `
function outer() {
  const msg = "hi";
  function inner() { return ___; }
  return inner();
}
console.log(outer());`,
  ["msg", "this.msg", "outer.msg", "window.msg"],
  "Inner functions read outer variables by name.",
  { prints: "hi" },
);

q = lesson("hoisting/undefined-and-undeclared");
q.p(
  1,
  "Match each situation with the result.",
  [
    ["let x; x", "undefined"],
    ["Reading a never-declared name", "ReferenceError"],
    ["typeof neverDeclared", '"undefined"'],
    ["A missing property", "undefined, with no error"],
  ],
  "`typeof` is safe even on undeclared names.",
);
q.s(1, "What does this print?", ["undefined", "null", "ReferenceError", "0"], "A missing argument is undefined.", {
  code: `console.log(((a, b) => b)(1));`,
  prints: "undefined",
});
q.t(2, "`undefined == null` is true but `undefined === null` is false.", true, "Loose equality treats them as a pair.");

q = lesson("hoisting/hoisting");
q.l(
  2,
  "Which line throws?",
  `
console.log(a);
var a = 1;
console.log(b);
let b = 2;`,
  3,
  "`b` is in the temporal dead zone until its declaration runs.",
);
q.s(
  1,
  "What does this print?",
  ["hi", "undefined", "A TypeError", "A ReferenceError"],
  "Function declarations are hoisted with their body.",
  {
    code: `
console.log(greet());
function greet() { return "hi"; }`,
    prints: "hi",
  },
);
q.s(
  2,
  "What happens?",
  ["TypeError: greet is not a function", "It prints hi", "ReferenceError", "It prints undefined"],
  "Only the `var` is hoisted, so `greet` is undefined at the call.",
  {
    code: `
greet();
var greet = () => console.log("hi");`,
  },
);

q = lesson("this-and-context/this-keyword");
q.s(
  2,
  "What does this print?",
  ["undefined", "Ann", "A ReferenceError", "null"],
  "A detached method is called without a receiver, so `this` is not the object.",
  {
    code: `
"use strict";
const user = { name: "Ann", get() { return this?.name; } };
const get = user.get;
console.log(get());`,
    prints: "undefined",
  },
);
q.t(1, "Arrow functions take `this` from the surrounding scope.", true, "They have no `this` of their own.");
q.p(
  2,
  "Match the call style with the value of `this`.",
  [
    ["obj.fn()", "obj"],
    ["new Fn()", "The new instance"],
    ["fn.call(x)", "x"],
    ["fn() in strict mode", "undefined"],
  ],
  "`this` depends on how the function is called.",
);

q = lesson("this-and-context/call-apply-bind");
q.f(
  1,
  "Pass the arguments as an array.",
  `
function sum(a, b) { return a + b; }
console.log(sum.___(null, [2, 3]));`,
  ["apply", "call", "bind", "invoke"],
  "`apply` takes an array; `call` takes a list.",
  { prints: "5" },
);
q.t(1, "`bind` returns a new function without calling the original.", true, "`call` and `apply` invoke immediately.");
q.s(3, "What does this print?", ["a", "b", "undefined", "A TypeError"], "A bound function cannot be re-bound.", {
  code: `
function who() { return this.id; }
const bound = who.bind({ id: "a" });
console.log(bound.call({ id: "b" }));`,
  prints: "a",
});

q = lesson("objects-and-prototypes/prototype-chain");
q.f(
  2,
  "Create an object that inherits from `animal`.",
  `
const animal = { legs: 4 };
const dog = Object.___(animal);
console.log(dog.legs, Object.keys(dog).length);`,
  ["create", "assign", "freeze", "clone"],
  "`Object.create` sets the prototype; `assign` would copy instead.",
  { prints: "4 0" },
);
q.t(
  1,
  "When a property is missing on an object, JavaScript looks up its prototype chain.",
  true,
  "The search ends at null.",
);
q.s(
  2,
  "What does this print?",
  ["true false", "true true", "false false", "false true"],
  "`in` checks the whole chain; `Object.hasOwn` only the object itself.",
  {
    code: `
const o = Object.create({ a: 1 });
console.log("a" in o, Object.hasOwn(o, "a"));`,
    prints: "true false",
  },
);

q = lesson("objects-and-prototypes/constructor-functions-and-new");
q.m(
  2,
  "What does `new Fn()` do?",
  ["Creates a new object", "Links it to Fn.prototype", "Runs Fn with this set to it"],
  ["Always returns whatever Fn returns", "Copies Fn.prototype's properties onto the object"],
  "A returned object replaces the instance; returned primitives are ignored.",
);
q.s(
  2,
  "What does this print?",
  ["Ann", "undefined", "1", "A TypeError"],
  "Returning a primitive from a constructor has no effect.",
  {
    code: `
function User() { this.name = "Ann"; return 1; }
console.log(new User().name);`,
    prints: "Ann",
  },
);
q.f(
  2,
  "Share one method between all instances.",
  `
function Dog() {}
Dog.___.bark = () => "woof";
console.log(new Dog().bark());`,
  ["prototype", "__proto", "constructor", "this"],
  "Instances inherit from the constructor's `prototype`.",
  { prints: "woof" },
);

q = lesson("objects-and-prototypes/es6-classes");
q.s(1, "What does this print?", ["function", "class", "object", "undefined"], "Classes are functions underneath.", {
  code: `
class A {}
console.log(typeof A);`,
  prints: "function",
});
q.f(
  2,
  "Update the private field.",
  `
class Counter {
  #count = 0;
  inc() { return ++this.___; }
}
console.log(new Counter().inc());`,
  ["#count", "count", "_count", '["count"]'],
  "The `#` is part of a private field's name, both where it is declared and where it is used.",
  { prints: "1" },
);
q.l(
  2,
  "Which line throws?",
  `
class A {}
class B extends A {
  constructor() {
    this.x = 1;
  }
}
new B();`,
  7,
  "A derived constructor must call `super()` before using `this`, so constructing `B` throws.",
);

q = lesson("objects-and-prototypes/property-descriptors");
q.l(
  2,
  "Which line throws?",
  `
"use strict";
const o = {};
Object.defineProperty(o, "id", { value: 1 });
o.id = 2;`,
  4,
  "Descriptors created this way default to writable: false.",
);
q.m(
  2,
  "Which flags does a data property descriptor have?",
  ["writable", "enumerable", "configurable"],
  ["private", "optional"],
  "Plus `value` itself.",
);
q.s(
  2,
  "What does this print?",
  ["false 1", "true 2", "false 2", "true 1"],
  "`Object.freeze` is shallow and ignores writes outside strict mode.",
  {
    code: `
const o = Object.freeze({ a: 1 });
o.a = 2;
console.log(!Object.isFrozen(o), o.a);`,
    prints: "false 1",
  },
);

q = lesson("collections-and-symbols/map-set-weak-map-weak-set");
q.s(1, "What does this print?", ["3", "4", "2", "1"], "A Set keeps only unique values.", {
  code: `console.log(new Set([1, 2, 2, 3]).size);`,
  prints: "3",
});
q.m(
  2,
  "What is true of `WeakMap`?",
  ["Keys must be objects or unregistered symbols", "Entries don't prevent garbage collection"],
  ["It can be iterated", "It has a size property"],
  "Weak collections cannot be enumerated.",
);
q.f(
  2,
  "Keep non-string keys intact.",
  `
const m = new ___();
const key = { id: 1 };
m.set(key, "x");
console.log(m.get(key));`,
  ["Map", "Object", "Set", "Array"],
  "Plain object keys become strings; Map keys keep their identity.",
  { prints: "x" },
);

q = lesson("collections-and-symbols/symbols");
q.s(
  1,
  "What does this print?",
  ["false", "true", "undefined", "A TypeError"],
  "Each Symbol call creates a unique value.",
  { code: `console.log(Symbol("a") === Symbol("a"));`, prints: "false" },
);
q.f(
  2,
  "Get the same symbol from the global registry.",
  `
const get = () => Symbol.___("app");
console.log(get() === get());`,
  ["for", "of", "get", "global"],
  "`Symbol.for` looks up or creates a shared symbol.",
  { prints: "true" },
);
q.t(
  2,
  "Symbol-keyed properties are skipped by `Object.keys` and `JSON.stringify`.",
  true,
  "Use `Object.getOwnPropertySymbols` to list them.",
);

q = lesson("collections-and-symbols/shallow-vs-deep-copy");
q.f(
  1,
  "Make a true deep copy.",
  `
const a = { n: { v: 1 } };
const b = ___;
b.n.v = 2;
console.log(a.n.v);`,
  ["structuredClone(a)", "{ ...a }", "Object.assign({}, a)", "Object.freeze(a)"],
  "Only `structuredClone` copies the nested object here.",
  { prints: "1" },
);
q.s(
  2,
  "What does this print?",
  ["2", "1", "undefined", "A TypeError"],
  "Spread copies the reference to the nested array.",
  {
    code: `
const a = { list: [1] };
const b = { ...a };
b.list.push(2);
console.log(a.list.length);`,
    prints: "2",
  },
);
q.m(
  3,
  "Which are lost or changed by `JSON.parse(JSON.stringify(x))`?",
  ["undefined properties", "Date objects", "Map contents"],
  ["String values", "Nested arrays of numbers"],
  "Dates become strings and Maps become {}.",
);

q = lesson("modules/modules-esm-vs-commonjs");
q.p(
  1,
  "Match each syntax with its module system.",
  [
    ["import x from 'y'", "ESM"],
    ["require('y')", "CommonJS"],
    ["module.exports = x", "CommonJS export"],
    ["export default x", "ESM export"],
  ],
  "Node supports both.",
);
q.t(
  2,
  "ES module imports are live, read-only bindings.",
  true,
  "Reassigning an imported name throws, and updates by the exporter are visible.",
);
q.s(
  2,
  'Which value does a file get with `.mjs` or `"type": "module"`?',
  ["It is treated as ESM", "It is treated as CommonJS", "It only runs in browsers", "It cannot use await"],
  "Node decides the module system from the extension or package.json.",
);

q = lesson("modules/dynamic-import-and-top-level-await");
q.s(
  1,
  'What does `import("./x.js")` return?',
  ["A promise of the module namespace", "The default export", "The module synchronously", "undefined"],
  "Dynamic import is asynchronous.",
);
q.t(
  2,
  "Top-level `await` works in ES modules but not in CommonJS scripts.",
  true,
  "A module that awaits delays the modules importing it.",
);
q.m(
  2,
  "Good uses of dynamic import?",
  ["Loading a route's code on demand", "Loading an optional polyfill"],
  ["Making a function synchronous", "Avoiding all bundling"],
  "It splits code and loads it when needed.",
);

/* ── Phase 6: more output questions (appended so earlier ids stay put) ── */

q = lesson("coercion/coercion-basics");
q.s(2, "What does this print?", ["2 12", "true1 34", "2 34"], "Arithmetic converts to numbers.", {
  code: 'console.log(true + 1, "3" * "4");',
  prints: "2 12",
});
q.s(2, "What does this print?", ["33 123", "123 123", "6 6"], "`+` runs left to right.", {
  code: 'console.log(1 + 2 + "3", "1" + 2 + 3);',
  prints: "33 123",
});

q = lesson("coercion/coercion-to-number");
q.s(2, "What does this print?", ["0 5 NaN", "NaN 5 NaN", "0 NaN NaN"], 'Arrays become strings first: "" and "5".', {
  code: "console.log(Number([]), Number([5]), Number({}));",
  prints: "0 5 NaN",
});
q.s(2, "What does this print?", ["12 16", "NaN NaN", "12 0"], "Whitespace is trimmed and hex prefixes are read.", {
  code: 'console.log(Number("  12  "), Number("0x10"));',
  prints: "12 16",
});

q = lesson("coercion/coercion-to-string");
q.s(
  2,
  "What does this print?",
  ["null true", "null false", "undefined true"],
  "Null and undefined inside arrays join as empty.",
  { code: 'console.log(String(null), String([null]) === "");', prints: "null true" },
);
q.s(2, "What does this print?", ["1,2 0", "[1,2] -0", "1,2 -0"], 'Converting -0 to a string gives "0".', {
  code: "console.log(`${[1, 2]}`, String(-0));",
  prints: "1,2 0",
});

q = lesson("coercion/coercion-to-primitive");
q.s(3, "What does this print?", ["[object Object]", "{}", "0"], 'Both become strings: "" and "[object Object]".', {
  code: "console.log([] + {});",
  prints: "[object Object]",
});
q.s(
  3,
  "What does this print?",
  ["string number", "number number", "string string"],
  "Dates prefer strings for `+` and numbers for `-`.",
  { code: "const d = new Date(0);\nconsole.log(typeof (d + 1), typeof (d - 1));", prints: "string number" },
);

q = lesson("coercion/coercion-to-boolean");
q.s(1, "What does this print?", ["true false", "false false", "true true"], "Any non-empty string is truthy.", {
  code: 'console.log(Boolean("false"), Boolean(0));',
  prints: "true false",
});
q.s(2, "What does this print?", ["t f", "f f", "t t"], "Objects are truthy, -0 is not.", {
  code: 'console.log([] ? "t" : "f", -0 ? "t" : "f");',
  prints: "t f",
});

q = lesson("equality/equality-comparisions");
q.s(2, "What does this print?", ["false true", "true true", "false false"], "`Object.is` tells the two zeros apart.", {
  code: "console.log(Object.is(0, -0), 0 === -0);",
  prints: "false true",
});
q.s(
  3,
  "What does this print?",
  ["true true false", "true true true", "false false false"],
  "Two strings compare as strings.",
  { code: 'console.log("0" == false, "" == 0, "0" == "");', prints: "true true false" },
);

q = lesson("equality/is-nan");
q.s(2, "What does this print?", ["true false", "true true", "false false"], "Only the global version converts first.", {
  code: "console.log(isNaN(undefined), Number.isNaN(undefined));",
  prints: "true false",
});
q.s(2, "What does this print?", ["NaN false", "1 false", "NaN true"], "NaN poisons maths and fails every comparison.", {
  code: "console.log(Math.max(1, NaN), NaN > 0);",
  prints: "NaN false",
});

q = lesson("equality/boxing");
q.s(2, "What does this print?", ["5.0 2", "5 2", "5.0 1"], "Primitives borrow methods from wrappers.", {
  code: 'console.log((5).toFixed(1), "ab".length);',
  prints: "5.0 2",
});
q.s(2, "What does this print?", ["true", "false", "undefined"], "A wrapper object is truthy.", {
  code: "console.log(!!new Boolean(false));",
  prints: "true",
});

q = lesson("scope/global-scope");
q.s(
  2,
  "What does this print?",
  ["number number", "number undefined", "undefined number"],
  "Both are visible; only their global-object behaviour differs.",
  { code: "var a = 1;\nlet b = 2;\nconsole.log(typeof a, typeof b);", prints: "number number" },
);
q.s(2, "What does this print?", ["5", "undefined", "A ReferenceError"], "Sloppy mode creates an accidental global.", {
  code: "function f() { g = 5; }\nf();\nconsole.log(g);",
  prints: "5",
});

q = lesson("scope/function-scope");
q.s(2, "What does this print?", ["1", "2", "undefined"], "The inner `var` is local.", {
  code: "var n = 1;\nfunction f() {\n  var n = 2;\n}\nf();\nconsole.log(n);",
  prints: "1",
});
q.s(2, "What does this print?", ["undefined", "number", "object"], "The IIFE keeps `x` private.", {
  code: "(function () {\n  var x = 1;\n})();\nconsole.log(typeof x);",
  prints: "undefined",
});

q = lesson("scope/block-scope");
q.s(2, "What does this print?", ["10", "2", "0"], "The loop variable shadows only inside the loop.", {
  code: "let i = 10;\nfor (let i = 0; i < 2; i++) {}\nconsole.log(i);",
  prints: "10",
});
q.s(2, "What does this print?", ["a\nundefined", "a\nstring", "undefined"], "Braces give the case its own scope.", {
  code: 'switch (1) {\n  case 1: {\n    const v = "a";\n    console.log(v);\n  }\n}\nconsole.log(typeof v);',
  prints: "a\nundefined",
});

q = lesson("scope/variable-scoping");
q.s(2, "What does this print?", ["outer", "inner!", "outer!"], "Only the inner variable changes.", {
  code: 'let a = "outer";\n{\n  let a = "inner";\n  a += "!";\n}\nconsole.log(a);',
  prints: "outer",
});
q.s(3, "What does this print?", ["10", "2", "1"], "The closure reads the current value.", {
  code: "let x = 1;\nfunction f() { x++; return () => x; }\nconst g = f();\nx = 10;\nconsole.log(g());",
  prints: "10",
});

q = lesson("scope/lexical-scoping");
q.s(2, "What does this print?", ["2", "1", "undefined"], "The nearest enclosing scope wins.", {
  code: "const v = 1;\nfunction outer() {\n  const v = 2;\n  return function () { return v; };\n}\nconsole.log(outer()());",
  prints: "2",
});
q.s(3, "What does this print?", ["1", "2", "undefined"], "`f` was written outside `run`.", {
  code: "let a = 1;\nconst f = () => a;\nfunction run() { let a = 2; return f(); }\nconsole.log(run());",
  prints: "1",
});

q = lesson("hoisting/undefined-and-undeclared");
q.s(
  2,
  "What does this print?",
  ["undefined undefined", "null undefined", "undefined null"],
  "A missing property and `typeof` on an unknown name are both safe.",
  { code: "const o = {};\nconsole.log(o.x, typeof y);", prints: "undefined undefined" },
);
q.s(
  2,
  "What does this print?",
  ["true NaN", "false NaN", "true 1"],
  "`void` yields undefined, which is NaN in maths.",
  { code: "console.log(void 0 === undefined, undefined + 1);", prints: "true NaN" },
);

q = lesson("hoisting/hoisting");
q.s(
  3,
  "What does this print?",
  ["function undefined", "function function", "undefined undefined"],
  "Only the declaration is hoisted with its body.",
  { code: "console.log(typeof f, typeof g);\nfunction f() {}\nvar g = function () {};", prints: "function undefined" },
);
q.s(
  3,
  "What does this print?",
  ["ReferenceError", "1", "undefined"],
  "The inner `x` is in its dead zone for the whole block.",
  {
    code: "let x = 1;\n{\n  try { console.log(x); } catch (e) { console.log(e.name); }\n  let x = 2;\n}",
    prints: "ReferenceError",
  },
);

q = lesson("this-and-context/this-keyword");
q.s(2, "What does this print?", ["1", "2", "undefined"], "The arrow keeps the method's `this`.", {
  code: "const o = { n: 1, f() { return [2].map(() => this.n); } };\nconsole.log(o.f()[0]);",
  prints: "1",
});
q.s(3, "What does this print?", ["b", "a", "undefined"], "`this` is the object before the dot.", {
  code: 'const a = { id: "a", who() { return this.id; } };\nconst b = { id: "b", who: a.who };\nconsole.log(b.who());',
  prints: "b",
});

q = lesson("this-and-context/call-apply-bind");
q.s(2, "What does this print?", ["ab", "ba", "aundefined"], "`bind` preset the first argument.", {
  code: 'function f(x, y) { return x + y; }\nconsole.log(f.bind(null, "a")("b"));',
  prints: "ab",
});
q.s(2, "What does this print?", ["9", "3", "NaN"], "`apply` spreads an array into arguments.", {
  code: "console.log(Math.max.apply(null, [3, 9, 1]));",
  prints: "9",
});

q = lesson("objects-and-prototypes/prototype-chain");
q.s(2, "What does this print?", ["1 2", "2 2", "1 1"], "Assigning creates an own property that shadows.", {
  code: "const p = { a: 1 };\nconst o = Object.create(p);\no.a = 2;\nconsole.log(p.a, o.a);",
  prints: "1 2",
});
q.s(3, "What does this print?", ["1", "0", "undefined"], "Mutating a shared prototype value affects everyone.", {
  code: "const p = { list: [] };\nconst a = Object.create(p), b = Object.create(p);\na.list.push(1);\nconsole.log(b.list.length);",
  prints: "1",
});

q = lesson("objects-and-prototypes/constructor-functions-and-new");
q.s(2, "What does this print?", ["1 false", "1 true", "undefined false"], "`x` lives on the prototype.", {
  code: 'function A() {}\nA.prototype.x = 1;\nconst a = new A();\nconsole.log(a.x, Object.hasOwn(a, "x"));',
  prints: "1 false",
});
q.s(
  3,
  "What does this print?",
  ["undefined 1", "1 1", "undefined undefined"],
  "Old instances keep the old prototype.",
  {
    code: "function A() {}\nconst a = new A();\nA.prototype = { y: 1 };\nconsole.log(a.y, new A().y);",
    prints: "undefined 1",
  },
);

q = lesson("objects-and-prototypes/es6-classes");
q.s(2, "What does this print?", ["1 2 undefined", "1 2 1", "undefined 2 1"], "Static fields belong to the class.", {
  code: "class A { static n = 1; m = 2; }\nconsole.log(A.n, new A().m, new A().n);",
  prints: "1 2 undefined",
});
q.s(3, "What does this print?", ["AB", "B", "BA"], "`super.hi()` calls the parent method.", {
  code: 'class A { hi() { return "A"; } }\nclass B extends A { hi() { return super.hi() + "B"; } }\nconsole.log(new B().hi());',
  prints: "AB",
});

q = lesson("objects-and-prototypes/property-descriptors");
q.s(3, "What does this print?", ["0 1", "1 1", "0 undefined"], "Defined properties are non-enumerable by default.", {
  code: 'const o = {};\nObject.defineProperty(o, "h", { value: 1 });\nconsole.log(Object.keys(o).length, o.h);',
  prints: "0 1",
});
q.s(2, "What does this print?", ["2 undefined", "1 undefined", "2 3"], "Sealing allows changes but no new keys.", {
  code: "const o = Object.seal({ a: 1 });\no.a = 2;\no.b = 3;\nconsole.log(o.a, o.b);",
  prints: "2 undefined",
});

q = lesson("collections-and-symbols/map-set-weak-map-weak-set");
q.s(2, "What does this print?", ["3", "2", "4"], "NaN is deduplicated; two objects are distinct.", {
  code: "const s = new Set([NaN, NaN, {}, {}]);\nconsole.log(s.size);",
  prints: "3",
});
q.s(2, "What does this print?", ["undefined true", "a true", "undefined false"], "Map keys keep their type.", {
  code: 'const m = new Map([[1, "a"]]);\nconsole.log(m.get("1"), m.has(1));',
  prints: "undefined true",
});

q = lesson("collections-and-symbols/symbols");
q.s(
  2,
  "What does this print?",
  ["Symbol(id) id", "id id", "Symbol(id) Symbol(id)"],
  "`description` is the label alone.",
  { code: 'const s = Symbol("id");\nconsole.log(s.toString(), s.description);', prints: "Symbol(id) id" },
);
q.s(2, "What does this print?", ['{"a":2}', '{"a":2,"Symbol()":1}', "{}"], "Symbol keys are skipped by JSON.", {
  code: "const k = Symbol();\nconsole.log(JSON.stringify({ [k]: 1, a: 2 }));",
  prints: '{"a":2}',
});

q = lesson("collections-and-symbols/shallow-vs-deep-copy");
q.s(2, "What does this print?", ["2", "1", "0"], "`slice` is shallow.", {
  code: "const a = [[1]];\nconst b = a.slice();\nb[0].push(2);\nconsole.log(a[0].length);",
  prints: "2",
});
q.s(2, "What does this print?", ["true", "false", "undefined"], "`structuredClone` keeps built-in types.", {
  code: "const a = { d: new Date(0) };\nconsole.log(structuredClone(a).d instanceof Date);",
  prints: "true",
});

q = lesson("modules/modules-esm-vs-commonjs");
q.s(
  3,
  "What does this print?",
  ["{}", '{"a":1}', "undefined"],
  "Reassigning the alias `exp` breaks its link to `mod.exports`.",
  {
    code: "const mod = { exports: {} };\nlet exp = mod.exports;\nexp = { a: 1 };\nconsole.log(JSON.stringify(mod.exports));",
    prints: "{}",
  },
);
q.s(2, "What does this print?", ["1", "undefined", "null"], "Adding properties works through the shared object.", {
  code: "const mod = { exports: {} };\nconst exp = mod.exports;\nexp.a = 1;\nconsole.log(mod.exports.a);",
  prints: "1",
});

q = lesson("modules/dynamic-import-and-top-level-await");
q.s(
  3,
  "What does this print?",
  ["loading\nafter\n1", "after\nloading\n1", "loading\n1\nafter"],
  "The function body starts at once; the result arrives later.",
  {
    code: 'const load = async () => { console.log("loading"); return 1; };\nconst p = load();\nconsole.log("after");\np.then((v) => console.log(v));',
    prints: "loading\nafter\n1",
  },
);
q.s(2, "What does this print?", ["true", "false", "undefined"], "Caching the promise returns the same one.", {
  code: "const once = (() => { let p; return () => (p ??= Promise.resolve({})); })();\nconsole.log(once() === once());",
  prints: "true",
});
