import { bank } from "./define.ts";

const { q, list } = bank("this", "this");

q(
  1,
  `const user = {
  name: "Ada",
  hello() { return "Hi " + this.name; },
};
console.log(user.hello());`,
  "Hi Ada",
  ["Hi undefined", "Hi", "TypeError"],
  "Called as `user.hello()`, `this` is the object before the dot.",
);

q(
  1,
  `const user = {
  name: "Ada",
  hello() { return this === user; },
};
const fn = user.hello;
console.log(user.hello(), fn.call(user));`,
  "true true",
  ["true false", "false true", "false false"],
  "A method call sets `this` to the object it is called on, and `call` sets it explicitly.",
);

q(
  1,
  `function who() {
  "use strict";
  return this;
}
console.log(who());`,
  "undefined",
  ["null", "{}", "[object Window]"],
  "In strict mode, a plain function call has no `this`, so it is `undefined` (in sloppy mode it would be the global object).",
);

q(
  1,
  `const obj = {
  n: 5,
  arrow: () => typeof this,
  regular() { return typeof this; },
};
console.log(obj.regular());`,
  "object",
  ["undefined", "number", "function"],
  '`regular` is called as a method, so `this` is `obj`, whose type is `"object"`.',
);

q(
  1,
  `function Person(name) { this.name = name; }
const p = new Person("Bo");
console.log(p.name);`,
  "Bo",
  ["undefined", "Person", "TypeError"],
  "`new` creates a fresh object, binds it to `this` during the call and returns it.",
);

q(
  2,
  `const user = {
  name: "Ada",
  hello() { return this?.name; },
};
const detached = user.hello;
console.log(detached());`,
  "undefined",
  ["Ada", "TypeError", "null"],
  "Taking the method off the object loses the receiver. In this module code `this` is `undefined`, so the optional chain gives `undefined`.",
);

q(
  2,
  `const o = {
  v: 1,
  regular() { return [1].map(function () { return this; })[0]; },
  arrow() { return [1].map(() => this)[0]; },
};
console.log(o.regular() === o, o.arrow() === o);`,
  "false true",
  ["true true", "true false", "false false"],
  "A regular callback gets its own `this` (not `o`), while an arrow function keeps the `this` of the surrounding method.",
);

q(
  2,
  `function greet(greeting) { return greeting + ", " + this.name; }
const ada = { name: "Ada" };
console.log(greet.call(ada, "Hi"), greet.apply(ada, ["Yo"]));`,
  "Hi, Ada Yo, Ada",
  ["Hi, Ada Yo, undefined", "Hi, undefined Yo, undefined", "Hi, Ada Yo"],
  "`call` takes arguments one by one and `apply` takes an array. Both set `this` to the first argument.",
);

q(
  2,
  `function show() { return this.id; }
const a = show.bind({ id: "A" });
const b = a.bind({ id: "B" });
console.log(a(), b());`,
  "A A",
  ["A B", "B B", "undefined undefined"],
  "A bound function keeps its first `this` for good. Binding it again has no effect.",
);

q(
  2,
  `class Counter {
  count = 0;
  inc() { this.count++; return this.count; }
  incArrow = () => { this.count++; return this.count; };
}
const c = new Counter();
const { incArrow } = c;
console.log(incArrow(), incArrow());`,
  "1 2",
  ["NaN NaN", "TypeError", "0 1"],
  "An arrow function class field is bound to the instance when it is created, so it still works after being pulled off the object.",
);

q(
  2,
  `const o = { x: 1, getX() { return this.x; } };
console.log((o.getX)(), (0, o.getX)?.call({ x: 2 }));`,
  "1 2",
  ["1 1", "undefined 2", "1 undefined"],
  "Wrapping a member access in parentheses keeps the receiver, so `(o.getX)()` still uses `o`. `.call({ x: 2 })` then sets `this` explicitly.",
);

q(
  3,
  `const obj = {
  name: "obj",
  later() {
    return new Promise((resolve) => setTimeout(() => resolve(this.name), 0));
  },
};
obj.later().then(console.log);`,
  "obj",
  ["undefined", "TypeError", "Promise"],
  "The arrow function passed to `setTimeout` uses the `this` of `later`, which is `obj`.",
);

q(
  3,
  `function Foo() {
  this.a = 1;
  return { a: 2 };
}
const f = new Foo();
console.log(f.a, f instanceof Foo);`,
  "2 false",
  ["1 true", "2 true", "1 false"],
  "If a constructor returns an object, `new` gives you that object instead of `this`. It is not a `Foo`.",
);

q(
  3,
  `const a = { name: "a", say() { return this.name; } };
const b = { name: "b" };
b.say = a.say;
console.log(a.say(), b.say(), (b.say = a.say)());`,
  "a b undefined",
  ["a a a", "a b b", "a b a"],
  "`this` depends on the call site. The assignment expression `(b.say = a.say)` evaluates to the bare function, so the call has no receiver.",
);

q(
  3,
  `function f() { return this; }
console.log(typeof f.call(5), typeof f.call("x"));`,
  "object object",
  ["number string", "number object", "undefined undefined"],
  "In sloppy mode, a primitive `this` is boxed into a wrapper object (`Number`, `String`). (In strict mode it would stay a primitive.)",
);

q(
  3,
  `const arrow = () => this === undefined;
const fn = function () { return this === undefined; };
console.log(arrow.call(null), fn.call(undefined));`,
  "false false",
  ["true true", "true false", "false true"],
  "An arrow function ignores `call`, so it keeps the module-level `this`. In a sloppy-mode function, an `undefined` `this` is replaced by the global object.",
);

/* ── Phase 6 ── */

q(
  1,
  'const o = { n: 5, f() { return this.n; } };\nconsole.log(o.f(), o["f"]());',
  "5 5",
  ["5 undefined", "undefined 5", "undefined undefined"],
  "Both call styles use `o` as the receiver.",
);
q(
  2,
  "const o = { n: 1, f() { return this?.n; } };\nconsole.log((0, o.f)(), (o.f)());",
  "undefined 1",
  ["1 1", "undefined undefined", "1 undefined"],
  "The comma operator detaches the method; parentheses alone do not.",
);
q(
  2,
  "function F() { this.a = 1; return { a: 2 }; }\nconsole.log(new F().a);",
  "2",
  ["1", "undefined", "3"],
  "A returned object replaces the new instance.",
);
q(
  3,
  'const o = {\n  n: "o",\n  f() { return () => this.n; },\n};\nconsole.log(o.f().call({ n: "other" }));',
  "o",
  ["other", "undefined", "null"],
  "`call` cannot change an arrow's `this`.",
);
q(
  3,
  "const obj = { n: 1, list: [1], f() { return this.list.map(function () { return this?.n; }, { n: 9 })[0]; } };\nconsole.log(obj.f());",
  "9",
  ["1", "undefined", "null"],
  "The second argument of `map` sets `this` for a normal callback.",
);

export default list;
