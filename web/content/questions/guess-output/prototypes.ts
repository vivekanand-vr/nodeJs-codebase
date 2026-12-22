import { bank } from "./define.ts";

const { q, list } = bank("prototypes", "proto");

q(
  1,
  `const animal = { eats: true };
const dog = Object.create(animal);
dog.barks = true;
console.log(dog.eats, dog.barks);`,
  "true true",
  ["undefined true", "true undefined", "undefined undefined"],
  "`dog` has its own `barks`, and `eats` is found by walking up the prototype chain to `animal`.",
);

q(
  1,
  `function Person() {}
Person.prototype.hi = () => "hi";
const p = new Person();
console.log(p.hi(), Object.hasOwn(p, "hi"));`,
  "hi false",
  ["hi true", "undefined false", "TypeError"],
  "The method lives on `Person.prototype`, shared by all instances. `hasOwn` only checks the object's own properties.",
);

q(
  1,
  `const a = {};
console.log(Object.getPrototypeOf(a) === Object.prototype);`,
  "true",
  ["false", "undefined", "null"],
  "Object literals inherit from `Object.prototype`, which is where methods like `toString` come from.",
);

q(
  1,
  `console.log(Object.getPrototypeOf(Object.prototype));`,
  "null",
  ["undefined", "{}", "Object"],
  "`Object.prototype` is the top of every chain, so its own prototype is `null`.",
);

q(
  1,
  `const o = Object.create(null);
console.log(typeof o.toString);`,
  "undefined",
  ["function", "object", "TypeError"],
  "An object created with a `null` prototype inherits nothing, not even `toString`.",
);

q(
  2,
  `function A() {}
A.prototype.x = 1;
const a = new A();
a.x = 2;
delete a.x;
console.log(a.x);`,
  "1",
  ["2", "undefined", "TypeError"],
  "Deleting the own property reveals the inherited one again, found on `A.prototype`.",
);

q(
  2,
  `function A() {}
const a = new A();
A.prototype.late = "yes";
console.log(a.late);`,
  "yes",
  ["undefined", "TypeError", "no"],
  "Instances look up properties on the prototype at access time, so adding to it later is visible to existing instances.",
);

q(
  2,
  `const proto = { greet() { return "hi " + this.name; } };
const o = Object.create(proto, { name: { value: "Zed", enumerable: true } });
console.log(o.greet(), Object.keys(o));`,
  "hi Zed [ 'name' ]",
  ["hi undefined [ 'name' ]", "hi Zed []", "hi Zed [ 'greet', 'name' ]"],
  "`this` in an inherited method is the object you called it on. `Object.keys` lists own enumerable keys only, so `greet` is not included.",
);

q(
  2,
  `function Animal() {}
function Dog() {}
Dog.prototype = Object.create(Animal.prototype);
const d = new Dog();
console.log(d instanceof Animal, d.constructor === Dog);`,
  "true false",
  ["true true", "false true", "false false"],
  "Replacing `Dog.prototype` wipes out its `constructor` property, so `d.constructor` is found further up (it is `Animal`). The chain still reaches `Animal.prototype`.",
);

q(
  2,
  `const o = { a: 1 };
const child = Object.create(o);
child.a++;
console.log(o.a, child.a, Object.hasOwn(child, "a"));`,
  "1 2 true",
  ["2 2 false", "1 1 false", "2 2 true"],
  "`child.a++` reads the inherited `1` and writes a new own property `2` on `child`. The parent is not changed.",
);

q(
  2,
  `const p = { items: [] };
const a = Object.create(p);
const b = Object.create(p);
a.items.push("x");
console.log(b.items.length);`,
  "1",
  ["0", "undefined", "2"],
  "`a.items` and `b.items` are the very same array on the prototype. Mutating it (rather than assigning) is shared by all.",
);

q(
  3,
  `const o = { x: 1 };
const child = Object.create(o);
for (const k in child) console.log(k);
console.log(Object.keys(child).length);`,
  "x\n0",
  ["x\n1", "0\n0", "\n1"],
  "`for…in` also visits enumerable inherited keys, but `Object.keys` only returns own ones.",
);

q(
  3,
  `function F() {}
const f = new F();
console.log(f.__proto__ === F.prototype, F.__proto__ === Function.prototype, typeof F.prototype);`,
  "true true object",
  ["true false object", "false true object", "true true function"],
  "An instance's prototype is `F.prototype`. `F` itself is a function, so its prototype is `Function.prototype`, and `F.prototype` is a plain object.",
);

q(
  3,
  `class A { hi() { return "A"; } }
class B extends A { hi() { return super.hi() + "B"; } }
const b = new B();
Object.setPrototypeOf(B.prototype, { hi() { return "X"; } });
console.log(b.hi());`,
  "XB",
  ["AB", "B", "X"],
  "`super` is looked up from the method's home object, `B.prototype`, at call time. After its prototype is swapped, `super.hi()` finds the new one.",
);

q(
  3,
  `const base = { v: 1 };
const o = Object.create(base);
Object.defineProperty(base, "v", { value: 1, writable: false });
o.v = 2;
console.log(o.v, Object.hasOwn(o, "v"));`,
  "1 false",
  ["2 true", "1 true", "2 false"],
  "A read-only property on the prototype blocks assignment through the chain. In sloppy mode the write is silently ignored.",
);

/* ── Phase 6 ── */

q(
  1,
  'const base = { hi() { return "hi"; } };\nconst o = Object.create(base);\nconsole.log(o.hi(), Object.keys(o).length);',
  "hi 0",
  ["hi 1", "undefined 0", "hi 2"],
  "The method is inherited, not copied.",
);
q(
  2,
  "function A() {}\nconst a = new A();\nA.prototype.v = 3;\nconsole.log(a.v);",
  "3",
  ["undefined", "null", "0"],
  "The lookup follows the live prototype.",
);
q(
  2,
  'const o = {};\nconsole.log("toString" in o, Object.hasOwn(o, "toString"));',
  "true false",
  ["false false", "true true", "false true"],
  "`toString` comes from Object.prototype.",
);
q(
  3,
  "const a = { n: 0, list: [] };\nconst b = Object.create(a);\nb.n++;\nb.list.push(1);\nconsole.log(a.n, a.list.length);",
  "0 1",
  ["1 1", "0 0", "1 0"],
  "`n++` creates an own property; `push` mutates the shared array.",
);
q(
  3,
  "class A {}\nclass B extends A {}\nconsole.log(Object.getPrototypeOf(B) === A, Object.getPrototypeOf(B.prototype) === A.prototype);",
  "true true",
  ["false true", "true false", "false false"],
  "`extends` links both the constructors and the prototypes.",
);

export default list;
