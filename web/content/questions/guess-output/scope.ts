import { bank } from "./define.ts";

const { q, list } = bank("scope", "scope");

q(
  1,
  `const x = "global";
function show() {
  const x = "local";
  console.log(x);
}
show();
console.log(x);`,
  "local\nglobal",
  ["global\nglobal", "local\nlocal", "global\nlocal"],
  "The inner `x` shadows the outer one only inside `show`. Outside the function, the global `x` is untouched.",
);

q(
  1,
  `function counter() {
  let n = 0;
  return () => ++n;
}
const c = counter();
c();
console.log(c());`,
  "2",
  ["1", "0", "undefined"],
  "The returned function closes over `n`. It keeps its own copy alive between calls, so the second call returns `2`.",
);

q(
  1,
  `if (true) {
  var a = 1;
  let b = 2;
}
console.log(typeof a, typeof b);`,
  "number undefined",
  ["number number", "undefined undefined", "undefined number"],
  '`var` ignores block scope, so `a` is visible after the block. `let` is block-scoped, so `b` is not declared out here (and `typeof` on an undeclared name is `"undefined"`).',
);

q(
  1,
  `function outer() {
  const msg = "hi";
  function inner() { return msg; }
  return inner();
}
console.log(outer());`,
  "hi",
  ["undefined", "ReferenceError", "inner"],
  "Inner functions can read variables of the functions around them. This lookup through enclosing scopes is the scope chain.",
);

q(
  1,
  `const c1 = makeCounter();
const c2 = makeCounter();
c1(); c1();
console.log(c1(), c2());

function makeCounter() {
  let count = 0;
  return () => ++count;
}`,
  "3 1",
  ["3 3", "1 1", "3 4"],
  "Every call to `makeCounter` creates a new `count`, so each closure has its own private counter.",
);

q(
  2,
  `const fns = [];
for (let i = 0; i < 3; i++) fns.push(() => i);
console.log(fns.map((f) => f()).join());`,
  "0,1,2",
  ["3,3,3", "2,2,2", "0,0,0"],
  "A `let` in a `for` header gets a fresh binding for every iteration, so each arrow function captures its own `i`.",
);

q(
  2,
  `var fns = [];
for (var i = 0; i < 3; i++) {
  fns.push(((j) => () => j)(i));
}
console.log(fns.map((f) => f()).join());`,
  "0,1,2",
  ["3,3,3", "undefined,undefined,undefined", "0,0,0"],
  "The immediately-invoked function receives the current `i` as `j`, giving each closure its own copy even though `var i` is shared.",
);

q(
  2,
  `let value = "outer";
function readValue() { return value; }
function run() {
  let value = "inner";
  return readValue();
}
console.log(run());`,
  "outer",
  ["inner", "undefined", "ReferenceError"],
  "Scope is lexical: `readValue` sees the scope where it was written (the top level), not the scope of whoever calls it.",
);

q(
  2,
  `function makeAdders() {
  const adders = {};
  for (const n of [1, 2, 3]) adders["add" + n] = (x) => x + n;
  return adders;
}
const { add1, add3 } = makeAdders();
console.log(add1(10), add3(10));`,
  "11 13",
  ["13 13", "11 11", "12 12"],
  "`const n` in a `for…of` is a new binding on each iteration, so each function adds its own number.",
);

q(
  2,
  `const o = {
  total: 0,
  add(n) { this.total += n; return this; },
};
const add = o.add;
o.add(1).add(2);
console.log(o.total);`,
  "3",
  ["0", "NaN", "1"],
  "`add` is called as a method each time, and it returns `this` so the calls chain. The detached `add` reference is never called.",
);

q(
  2,
  `const secret = (() => {
  let hidden = 42;
  return { get: () => hidden, set: (v) => { hidden = v; } };
})();
secret.set(7);
console.log(secret.get(), secret.hidden);`,
  "7 undefined",
  ["42 undefined", "7 7", "42 42"],
  "Only `get` and `set` can reach `hidden`; it is not a property of the returned object. That is the module pattern.",
);

q(
  3,
  `var x = 1;
function f() {
  console.log(x);
  var x = 2;
  function g() { console.log(x); }
  g();
}
f();`,
  "undefined\n2",
  ["1\n2", "undefined\nundefined", "1\n1"],
  "`var x` is hoisted inside `f`, so the first log sees `undefined`. By the time `g` runs, `x` has been assigned `2`.",
);

q(
  3,
  `const x = 10;
function a() {
  const x = 20;
  return function b() {
    return function c() { return x; };
  };
}
console.log(a()()());`,
  "20",
  ["10", "undefined", "ReferenceError"],
  "`c` looks outwards: its own scope, then `b`'s, then `a`'s, and finds `x = 20` before it reaches the global `x`.",
);

q(
  3,
  `let n = 1;
const getN = () => n;
n = 2;
const copy = n;
n = 3;
console.log(getN(), copy);`,
  "3 2",
  ["1 2", "3 3", "2 2"],
  "A closure sees the variable, not a snapshot of its value, so `getN` reads the latest `n`. `copy` captured the value at that moment.",
);

q(
  3,
  `function make() {
  const list = [];
  for (var i = 0; i < 2; i++) {
    let j = i * 10;
    list.push(() => [i, j].join("-"));
  }
  return list;
}
console.log(make().map((f) => f()).join());`,
  "2-0,2-10",
  ["0-0,1-10", "2-0,2-0", "0-0,0-10"],
  "`var i` is shared and ends at `2`, but `let j` is new per iteration and holds `0` and `10`.",
);

/* ── Phase 6 ── */

q(
  1,
  "let n = 1;\nif (true) { let n = 2; }\nconsole.log(n);",
  "1",
  ["2", "undefined", "3"],
  "The inner `n` is a different variable.",
);
q(
  2,
  "let count = 0;\nfunction inc() { count++; }\nfunction run() { let count = 10; inc(); return count; }\nconsole.log(run(), count);",
  "10 1",
  ["11 0", "10 0", "11 1"],
  "`inc` updates the variable where it was written.",
);
q(
  2,
  "const fs = [];\nfor (var i = 0; i < 2; i++) { let j = i; fs.push(() => i + j); }\nconsole.log(fs[0](), fs[1]());",
  "2 3",
  ["0 2", "4 4", "1 3"],
  "`i` is shared (2 at the end); `j` is per iteration.",
);
q(2, "var x = 1;\n{\n  var x = 2;\n}\nconsole.log(x);", "2", ["1", "undefined", "3"], "`var` ignores blocks.");
q(
  3,
  'let x = "a";\nfunction f(x, g = () => x) {\n  x = "c";\n  return g();\n}\nconsole.log(f("b"), x);',
  "c a",
  ["b a", "a a", "c c"],
  "The default closes over the parameter `x`.",
);

export default list;
