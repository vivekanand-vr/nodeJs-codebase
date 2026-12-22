import { bank } from "./define.ts";

const { q, list } = bank("classes", "classes");

q(
  1,
  `class A {
  constructor() { this.x = 1; }
}
console.log(new A().x, typeof A);`,
  "1 function",
  ["1 class", "undefined function", "1 object"],
  'A class is a special kind of function, so `typeof` returns `"function"`.',
);

q(
  1,
  `class Dog {
  speak() { return "Woof"; }
}
class Puppy extends Dog {}
console.log(new Puppy().speak());`,
  "Woof",
  ["undefined", "TypeError", "Puppy"],
  "A subclass inherits the parent's methods through the prototype chain.",
);

q(
  1,
  `class A {
  static hello() { return "static"; }
}
console.log(A.hello(), typeof new A().hello);`,
  "static undefined",
  ["static function", "undefined undefined", "TypeError"],
  "Static methods belong to the class itself, not to its instances.",
);

q(
  1,
  `class A {
  #secret = 1;
  get() { return this.#secret; }
}
const a = new A();
console.log(a.get(), a.secret);`,
  "1 undefined",
  ["1 1", "undefined undefined", "SyntaxError"],
  "A `#private` field is only reachable inside the class body. `a.secret` is simply a property that does not exist.",
);

q(
  1,
  `class P {
  constructor(name) { this.name = name; }
  toString() { return "P:" + this.name; }
}
console.log(\`\${new P("x")}\`);`,
  "P:x",
  ["[object Object]", "x", "P"],
  "Template literals convert objects to strings with `toString`, which the class overrides.",
);

q(
  2,
  `class A {
  constructor() { console.log("A"); }
}
class B extends A {
  constructor() {
    console.log("B1");
    super();
    console.log("B2");
  }
}
new B();`,
  "B1\nA\nB2",
  ["A\nB1\nB2", "B1\nB2\nA", "A\nB2"],
  "In a derived constructor, code before `super()` runs first, and `super()` runs the parent constructor.",
);

q(
  2,
  `class A {
  constructor() { try { this.x = 1; } catch (e) { console.log(e.name); } }
}
class B extends A {
  constructor() {
    try { this.y = 2; } catch (e) { console.log(e.name); }
    super();
  }
}
new B();`,
  "ReferenceError",
  ["TypeError", "undefined", "SyntaxError"],
  "In a derived class `this` does not exist until `super()` has returned, so touching it first throws a `ReferenceError`.",
);

q(
  2,
  `class A {
  x = 1;
  constructor() { console.log(this.x, this.y); }
}
class B extends A {
  y = 2;
}
new B();`,
  "1 undefined",
  ["1 2", "undefined 2", "undefined undefined"],
  "Parent fields are set up and its constructor runs before the child's own fields exist, so `y` is not there yet.",
);

q(
  2,
  `class A {
  static count = 0;
  constructor() { A.count++; }
}
new A(); new A();
class B extends A {}
new B();
console.log(A.count, B.count);`,
  "3 3",
  ["2 1", "3 0", "2 2"],
  "`B` inherits static members through its own prototype chain, so `B.count` reads `A.count`. All three constructions increase the same counter.",
);

q(
  2,
  `class A {
  get v() { return 1; }
  set v(x) { console.log("set", x); }
}
const a = new A();
a.v = 5;
console.log(a.v);`,
  "set 5\n1",
  ["5\n5", "set 5\n5", "1\n1"],
  "Assigning calls the setter, which here does not store anything. Reading calls the getter, which always returns `1`.",
);

q(
  2,
  `class A { m() { return "A"; } }
class B extends A { m() { return super.m() + "B"; } }
class C extends B { m() { return super.m() + "C"; } }
console.log(new C().m());`,
  "ABC",
  ["CBA", "C", "A"],
  "Each `super.m()` calls the parent's version first, so the strings are built from the top of the chain down.",
);

q(
  3,
  `class A {
  static create() { return new this(); }
}
class B extends A {}
console.log(B.create() instanceof B, A.create() instanceof B);`,
  "true false",
  ["false false", "true true", "false true"],
  "Inside a static method, `this` is the class it was called on, so `B.create()` builds a `B`.",
);

q(
  3,
  `class A {
  constructor() { return { custom: true }; }
}
class B extends A {
  constructor() { super(); this.own = 1; }
}
const b = new B();
console.log(b instanceof B, b.custom, b.own);`,
  "false true 1",
  ["true true 1", "true undefined 1", "false true undefined"],
  "`A`'s constructor returns a different object, so `super()` makes `this` that object. `B` then adds `own` to it, but it is not a `B`.",
);

q(
  3,
  `class Temp {
  static #count = 0;
  static inc() { return ++Temp.#count; }
  static get count() { return Temp.#count; }
}
Temp.inc(); Temp.inc();
console.log(Temp.count, Object.keys(Temp));`,
  "2 []",
  ["2 [ 'count' ]", "0 []", "2 [ '#count' ]"],
  "Private static fields are invisible to reflection. Accessors defined with `get` are not enumerable, so `Object.keys` finds nothing.",
);

q(
  3,
  `const Mixin = (Base) => class extends Base { hi() { return "hi " + super.name(); } };
class P { name() { return "p"; } }
class Q extends Mixin(P) {}
console.log(new Q().hi(), Object.getPrototypeOf(Q).name === "");`,
  "hi p true",
  ["hi undefined true", "hi p false", "TypeError"],
  "A mixin is a function that returns a class extending its argument. That anonymous class expression has an empty `name`.",
);

/* ── Phase 6 ── */

q(
  1,
  "class A { x = 1; }\nconsole.log(new A().x, typeof A.x);",
  "1 undefined",
  ["1 number", "undefined number", "1 object"],
  "Fields belong to instances, not the class.",
);
q(
  2,
  "class A {\n  get v() { return this._v ?? 0; }\n  set v(n) { this._v = n * 2; }\n}\nconst a = new A();\na.v = 4;\nconsole.log(a.v);",
  "8",
  ["4", "0", "16"],
  "The setter stores double.",
);
q(
  2,
  "class A { static count = 0; constructor() { A.count++; } }\nnew A(); new A();\nconsole.log(A.count);",
  "2",
  ["0", "1", "undefined"],
  "Static state is shared by all instances.",
);
q(
  3,
  'class A {\n  constructor() { this.init(); }\n  init() { this.v = "A"; }\n}\nclass B extends A {\n  v = "field";\n  init() { this.v = "B"; }\n}\nconsole.log(new B().v);',
  "field",
  ["B", "A", "undefined"],
  "Child fields are set after the parent constructor returns.",
);
q(
  3,
  "class A { #n = 1; static read(o) { return #n in o; } }\nconsole.log(A.read(new A()), A.read({}));",
  "true false",
  ["true true", "false false", "false true"],
  "`#n in o` checks whether the object has that private field.",
);

export default list;
