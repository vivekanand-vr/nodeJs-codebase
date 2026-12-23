import { bank } from "./define.ts";

const { q, list } = bank("generators", "generators");

q(
  1,
  `function* gen() {
  yield 1;
  yield 2;
}
const g = gen();
console.log(g.next().value, g.next().value);`,
  "1 2",
  ["1 1", "undefined undefined", "2 2"],
  "Each `next()` runs the generator up to the next `yield` and returns the yielded value.",
);

q(
  1,
  `function* gen() { yield "a"; }
const g = gen();
console.log(g.next(), g.next());`,
  "{ value: 'a', done: false } { value: undefined, done: true }",
  [
    "{ value: 'a', done: true } { value: undefined, done: true }",
    "{ value: 'a', done: false } undefined",
    "'a' undefined",
  ],
  "`next()` returns `{ value, done }`. When the body is finished, `done` is `true` and the value is `undefined`.",
);

q(
  1,
  `function* gen() { yield 1; yield 2; yield 3; }
console.log([...gen()]);`,
  "[ 1, 2, 3 ]",
  ["[]", "[ 1 ]", "[ undefined ]"],
  "Generators are iterable, so spread collects every yielded value.",
);

q(
  1,
  `function* gen() {
  console.log("start");
  yield 1;
}
const g = gen();
console.log("created");
g.next();`,
  "created\nstart",
  ["start\ncreated", "created", "start"],
  "Calling a generator function runs none of its body. The code starts on the first `next()`.",
);

q(
  1,
  `const it = [10, 20][Symbol.iterator]();
console.log(it.next().value, it.next().value, it.next().done);`,
  "10 20 true",
  ["10 20 false", "10 10 true", "0 1 true"],
  "Arrays are iterable. After the last item, `done` becomes `true` on the following call.",
);

q(
  2,
  `function* gen() {
  const x = yield 1;
  console.log("got", x);
}
const g = gen();
g.next("ignored");
g.next("hello");`,
  "got hello",
  ["got ignored", "got undefined", "got 1"],
  "The value passed to `next(v)` becomes the result of the `yield` that paused the generator. The first `next` has no paused `yield` to receive it.",
);

q(
  2,
  `function* inner() { yield "b"; yield "c"; }
function* outer() { yield "a"; yield* inner(); yield "d"; }
console.log([...outer()].join(""));`,
  "abcd",
  ["abd", "a[object Generator]d", "adbc"],
  "`yield*` hands control over to another iterable and yields each of its values in turn.",
);

q(
  2,
  `function* gen() {
  try {
    yield 1;
    yield 2;
  } finally {
    console.log("cleanup");
  }
}
for (const v of gen()) {
  console.log(v);
  break;
}`,
  "1\ncleanup",
  ["1", "1\n2\ncleanup", "cleanup\n1"],
  "Leaving a `for…of` early calls the generator's `return()`, which runs the `finally` block.",
);

q(
  2,
  `function* gen() { return "end"; yield "never"; }
console.log([...gen()], gen().next());`,
  "[] { value: 'end', done: true }",
  [
    "[ 'end' ] { value: 'end', done: true }",
    "[ 'never' ] { value: 'never', done: false }",
    "[] { value: undefined, done: true }",
  ],
  "A `return` value is reported with `done: true`, but iteration (spread, for…of) ignores it.",
);

q(
  2,
  `const obj = {
  *[Symbol.iterator]() { yield 1; yield 2; },
};
console.log(Math.max(...obj), Array.from(obj));`,
  "2 [ 1, 2 ]",
  ["NaN [ 1, 2 ]", "2 []", "2 [ 2 ]"],
  "Defining `Symbol.iterator` as a generator method makes an object iterable, so spread and `Array.from` both work.",
);

q(
  2,
  `function* take(n, it) {
  let i = 0;
  for (const v of it) {
    if (i++ >= n) return;
    yield v;
  }
}
function* naturals() { let n = 1; while (true) yield n++; }
console.log([...take(3, naturals())]);`,
  "[ 1, 2, 3 ]",
  ["[ 1, 2, 3, 4 ]", "[ 0, 1, 2 ]", "[ 1, 2 ]"],
  "Generators are lazy, so an infinite sequence is fine as long as you stop pulling. `take` stops after `n` values.",
);

q(
  3,
  `function* gen() {
  const a = yield 1;
  const b = yield a * 2;
  return a + b;
}
const g = gen();
console.log(g.next().value, g.next(5).value, g.next(7).value);`,
  "1 10 12",
  ["1 2 3", "1 10 7", "1 5 7"],
  "The first `next()` yields `1`. `next(5)` makes `a = 5` and yields `10`. `next(7)` makes `b = 7` and returns `a + b = 12`.",
);

q(
  3,
  `function* gen() {
  try {
    yield 1;
  } catch (e) {
    console.log("caught", e);
    yield 99;
  }
}
const g = gen();
g.next();
console.log(g.throw("oops").value);`,
  "caught oops\n99",
  ["99", "caught oops", "oops\n99"],
  "`throw()` raises the error at the paused `yield`. The generator catches it, logs it, and keeps going to the next `yield`.",
);

q(
  3,
  `function* gen() {
  const r = yield* sub();
  console.log("sub returned", r);
}
function* sub() { yield 1; return "R"; }
console.log([...gen()]);`,
  "sub returned R\n[ 1 ]",
  ["[ 1 ]\nsub returned R", "[ 1, 'R' ]", "sub returned undefined\n[ 1 ]"],
  "`yield*` evaluates to the delegate's return value. Spread collects the yielded `1` only, and logging happens while the spread runs, so it appears first.",
);

q(
  3,
  `const g = (function* () { yield 1; yield 2; })();
const [a] = g;
console.log(a, g.next());`,
  "1 { value: undefined, done: true }",
  ["1 { value: 2, done: false }", "1 { value: 1, done: false }", "[ 1, 2 ] { value: undefined, done: true }"],
  "Array destructuring takes only what it needs, but it then closes the iterator by calling `return()`, which finishes the generator.",
);

/* ── Phase 6 ── */

q(
  1,
  'function* g() { yield "a"; yield "b"; }\nfor (const x of g()) console.log(x);',
  "a\nb",
  ["a", "b", "[object Generator]"],
  "`for…of` drives the generator to the end.",
);
q(
  2,
  "function* g() { yield 1; yield 2; yield 3; }\nconst [a, , c] = g();\nconsole.log(a, c);",
  "1 3",
  ["1 2", "2 3", "1 undefined"],
  "Destructuring pulls values in order and can skip one.",
);
q(
  2,
  'function* g() { console.log("in"); yield 1; }\nconst it = g();\nconsole.log("made");\nit.next();',
  "made\nin",
  ["in\nmade", "made", "in"],
  "The body waits for the first `next`.",
);
q(
  3,
  'function* g() {\n  try { yield 1; yield 2; }\n  finally { console.log("closed"); }\n}\nfor (const x of g()) { console.log(x); break; }',
  "1\nclosed",
  ["1", "1\n2\nclosed", "closed\n1"],
  "`break` closes the generator, running `finally`.",
);
q(
  3,
  "function* g() { const a = yield 1; yield a * 2; }\nconst it = g();\nconsole.log(it.next(5).value, it.next(10).value);",
  "1 20",
  ["1 10", "5 20", "10 20"],
  "The first argument is ignored; the second becomes `a`.",
);

export default list;
