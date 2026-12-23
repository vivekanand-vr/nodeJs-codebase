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
