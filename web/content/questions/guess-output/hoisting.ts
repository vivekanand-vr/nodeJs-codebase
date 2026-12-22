import { bank } from "./define.ts";

const { q, list } = bank("hoisting", "hoisting");

q(
  1,
  `console.log(a);
var a = 5;`,
  "undefined",
  ["5", "ReferenceError", "null"],
  "`var` declarations are hoisted and start as `undefined`. Only the assignment stays where it is written.",
);

q(
  1,
  `try {
  console.log(b);
  let b = 5;
} catch (e) {
  console.log(e.name);
}`,
  "ReferenceError",
  ["undefined", "TypeError", "5"],
  "`let` is hoisted but sits in the temporal dead zone until its declaration runs, so reading it earlier throws a `ReferenceError`.",
);

q(
  1,
  `console.log(greet());
function greet() { return "hi"; }`,
  "hi",
  ["undefined", "ReferenceError", "TypeError"],
  "Function declarations are hoisted together with their bodies, so you can call them before the line where they are written.",
);

q(
  1,
  `try {
  hello();
} catch (e) {
  console.log(e.name);
}
var hello = function () { return 1; };`,
  "TypeError",
  ["ReferenceError", "undefined", "1"],
  "`var hello` is hoisted as `undefined`, but the function is only assigned later. Calling `undefined` is a `TypeError`.",
);

q(
  1,
  `var x = 1;
var x = 2;
console.log(x);`,
  "2",
  ["1", "SyntaxError", "undefined"],
  "`var` allows redeclaration. The second `var x` is just a new assignment of `2`.",
);

q(
  2,
  `let y = 1;
{
  try {
    console.log(y);
  } catch (e) {
    console.log(e.name);
  }
  let y = 2;
}`,
  "ReferenceError",
  ["1", "2", "undefined"],
  "The inner `let y` is hoisted to the top of its block, shadowing the outer `y` from the start, so reading `y` before the declaration is in the dead zone.",
);

q(
  2,
  `console.log(typeof f, typeof g);
function f() {}
var g = function () {};`,
  "function undefined",
  ["function function", "undefined undefined", "undefined function"],
  "`f` is fully hoisted. `g` is a `var`, so it exists but is still `undefined` when `typeof` runs.",
);

q(
  2,
  `function foo() { return 1; }
var foo;
console.log(typeof foo);`,
  "function",
  ["undefined", "number", "object"],
  "A `var` declaration with no initializer does not overwrite an existing function binding, so `foo` is still the function.",
);

q(
  2,
  `function foo() { return 1; }
var foo = 2;
console.log(typeof foo);`,
  "number",
  ["function", "undefined", "object"],
  "The function is hoisted first, but then the line `var foo = 2` runs and assigns a number over it.",
);

q(
  2,
  `console.log(typeof undeclared);
try {
  console.log(typeof t);
} catch (e) {
  console.log(e.name);
}
let t = 1;`,
  "undefined\nReferenceError",
  ["undefined\nundefined", "undefined\nnumber", "ReferenceError\nReferenceError"],
  "`typeof` is safe on a name that was never declared, but it throws for a `let` that is still in its dead zone.",
);

q(
  2,
  `var a = 1;
function show() {
  console.log(a);
  var a = 2;
}
show();`,
  "undefined",
  ["1", "2", "ReferenceError"],
  "Inside `show`, `var a` is hoisted to the top of the function and shadows the outer `a`, but it has not been assigned yet.",
);

q(
  3,
  `if (true) {
  function inner() { return "block"; }
}
console.log(typeof inner);`,
  "function",
  ["undefined", "object", "ReferenceError"],
  "In sloppy mode, a function declared in a block is also hoisted as a `var` to the enclosing function or script scope (Annex B behaviour), so it is visible outside the block.",
);

q(
  3,
  `const fns = [];
for (var i = 0; i < 3; i++) fns.push(() => i);
console.log(fns.map((f) => f()).join());`,
  "3,3,3",
  ["0,1,2", "2,2,2", "undefined,undefined,undefined"],
  "`var i` is one variable shared by the whole loop. By the time the arrow functions run, it has reached `3`.",
);

q(
  3,
  `var v = "outer";
function test() {
  console.log(v);
  if (false) { var v = "inner"; }
}
test();`,
  "undefined",
  ["outer", "inner", "ReferenceError"],
  "Even though the `if` body never runs, `var v` is hoisted to the top of `test`, shadowing the outer one with `undefined`.",
);

q(
  3,
  `try {
  let z = z || 1;
} catch (e) {
  console.log(e.name, e.message);
}`,
  "ReferenceError Cannot access 'z' before initialization",
  ["undefined 1", "ReferenceError z is not defined", "TypeError z is not a function"],
  "The right side runs while `z` is still in the dead zone, so reading it throws. The message says it cannot be accessed before initialization, not that it is undefined.",
);

/* ── Phase 6 ── */

q(
  1,
  "console.log(a);\nvar a = 2;\nconsole.log(a);",
  "undefined\n2",
  ["2\n2", "null\n2", "undefined\nundefined"],
  "The declaration is hoisted, the assignment is not.",
);
q(
  2,
  "var f = 1;\nfunction f() {}\nconsole.log(typeof f);",
  "number",
  ["function", "undefined", "object"],
  "The assignment runs after both declarations are hoisted.",
);
q(
  2,
  'console.log(g());\nfunction g() { return "first"; }\nfunction g() { return "second"; }',
  "second",
  ["first", "undefined", "first\nsecond"],
  "The later declaration replaces the earlier one.",
);
q(
  2,
  "let r;\ntry { r = typeof x; } catch (e) { r = e.name; }\nlet x;\nconsole.log(r);",
  "ReferenceError",
  ["undefined", "TypeError", "object"],
  "`typeof` is not safe inside the temporal dead zone.",
);
q(
  3,
  'var v = "g";\nfunction f() {\n  if (!v) {\n    var v = "l";\n  }\n  return v;\n}\nconsole.log(f());',
  "l",
  ["g", "undefined", "null"],
  "The local `v` is hoisted as undefined, so the condition is true.",
);

export default list;
