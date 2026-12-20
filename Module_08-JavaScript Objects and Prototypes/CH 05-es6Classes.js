/*
 * ============================================================
 *  CH 05 - ES6+ Classes (fields, #private, static, getters)
 * ============================================================
 *
 *  THEORY:
 *  -------
 *  `class` is (mostly) syntactic sugar over constructor functions +
 *  prototypes, with stricter, safer semantics:
 *   - class bodies are always in strict mode
 *   - must be called with `new` (TypeError otherwise)
 *   - class declarations are hoisted but stay in the TDZ
 *   - methods are non-enumerable
 *
 *  ANATOMY:
 *  ┌──────────────────────────┬──────────────────────────────────────┐
 *  │ constructor(...)         │ runs on `new`                        │
 *  │ field = value            │ public instance field (own property) │
 *  │ #field                   │ TRULY private field (hard privacy)   │
 *  │ method() {}              │ on Class.prototype (shared)          │
 *  │ #method() {}             │ private method                       │
 *  │ get x() / set x(v)       │ accessors                            │
 *  │ static x / static m()    │ on the class itself                  │
 *  │ static { ... }           │ static initialisation block          │
 *  │ extends / super          │ inheritance                          │
 *  └──────────────────────────┴──────────────────────────────────────┘
 *
 *  KEY POINTS:
 *  -----------
 *  - In a subclass constructor you MUST call super() before using `this`.
 *  - `#x in obj` checks whether obj has the private field (brand check).
 *  - Private names are lexically scoped to the class body; even
 *    subclasses can't access a parent's #private fields.
 *  - Class fields that are arrow functions are created PER INSTANCE.
 * ============================================================
 */

// ─── 1. BASIC CLASS ──────────────────────────────────────────

class Product {
  constructor(name, price) {
    this.name = name;
    this.price = price;
  }
  label() {
    return `${this.name}: ₹${this.price}`;
  }
}
const pen = new Product("Pen", 20);
console.log(pen.label());                             // Output: Pen: ₹20
console.log(typeof Product);                          // Output: function
console.log(Object.getPrototypeOf(pen) === Product.prototype); // Output: true
console.log(Object.keys(pen));                        // Output: [ 'name', 'price' ] (methods non-enumerable)

try {
  Product("x", 1);
} catch (e) {
  console.log(e.constructor.name);                    // Output: TypeError (needs new)
}

// ─── 2. FIELDS & PRIVATE STATE ───────────────────────────────

class BankAccount {
  owner;                  // public field
  #balance = 0;           // private field
  static #count = 0;      // private static field

  constructor(owner) {
    this.owner = owner;
    BankAccount.#count++;
  }
  deposit(amount) {
    this.#assertPositive(amount);
    this.#balance += amount;
    return this;          // enable chaining
  }
  get balance() {         // read-only accessor
    return this.#balance;
  }
  #assertPositive(n) {    // private method
    if (n <= 0) throw new RangeError("Amount must be positive");
  }
  static get count() {
    return BankAccount.#count;
  }
  static isAccount(obj) {
    return #balance in obj; // brand check
  }
}

const acc = new BankAccount("Riya").deposit(500).deposit(250);
console.log(acc.balance);          // Output: 750
acc.balance = 1_000_000;           // no setter → ignored (TypeError in strict code)
console.log(acc.balance);          // Output: 750
console.log(acc["#balance"]);      // Output: undefined (not a normal property)
console.log(Object.keys(acc));     // Output: [ 'owner' ]
console.log(BankAccount.count);    // Output: 1
console.log(BankAccount.isAccount(acc), BankAccount.isAccount({})); // Output: true false

// ─── 3. GETTERS & SETTERS WITH VALIDATION ────────────────────

class Temperature {
  #celsius = 0;
  get fahrenheit() {
    return this.#celsius * 9 / 5 + 32;
  }
  set fahrenheit(f) {
    this.#celsius = (f - 32) * 5 / 9;
  }
  get celsius() {
    return this.#celsius;
  }
}
const t = new Temperature();
t.fahrenheit = 212;
console.log(t.celsius, t.fahrenheit); // Output: 100 212

// ─── 4. INHERITANCE: extends & super ─────────────────────────

class Shape {
  constructor(name) {
    this.name = name;
  }
  area() {
    return 0;
  }
  toString() {
    return `${this.name} with area ${this.area().toFixed(2)}`;
  }
}
class Circle extends Shape {
  constructor(r) {
    super("Circle");       // must come before `this`
    this.r = r;
  }
  area() {
    return Math.PI * this.r ** 2;
  }
}
class Square extends Shape {
  constructor(side) {
    super("Square");
    this.side = side;
  }
  area() {
    return this.side ** 2;
  }
  toString() {
    return `[SQ] ${super.toString()}`; // call parent's method
  }
}
for (const s of [new Circle(1), new Square(3)]) console.log(String(s));
// Output: Circle with area 3.14
//         [SQ] Square with area 9.00

class Broken extends Shape {
  constructor() {
    try {
      this.x = 1;
    } catch (e) {
      console.log(e.constructor.name); // Output: ReferenceError (this before super)
    }
    super("ok");
  }
}
new Broken();

// ─── 5. STATIC MEMBERS & STATIC BLOCKS ───────────────────────

class Config {
  static defaults = { retries: 3 };
  static env;
  static {
    // runs once when the class is defined — complex static setup
    Config.env = typeof process !== "undefined" ? "node" : "browser";
  }
  static create(overrides) {
    return { ...Config.defaults, ...overrides };
  }
}
console.log(Config.env);                     // Output: node
console.log(Config.create({ retries: 5 }));  // Output: { retries: 5 }

// ─── 6. CLASSES ARE SUGAR — PROOF ────────────────────────────

console.log(Object.getPrototypeOf(Circle) === Shape);                     // Output: true (static inheritance)
console.log(Object.getPrototypeOf(Circle.prototype) === Shape.prototype); // Output: true

// ─── 7. ARROW FIELD vs PROTOTYPE METHOD ──────────────────────

class Clicker {
  count = 0;
  onClickArrow = () => ++this.count; // per instance, auto-bound
  onClickMethod() {                  // shared, NOT bound
    return ++this.count;
  }
}
const c1 = new Clicker();
const c2 = new Clicker();
console.log(c1.onClickArrow === c2.onClickArrow);   // Output: false (memory per instance)
console.log(c1.onClickMethod === c2.onClickMethod); // Output: true
const detached = c1.onClickArrow;
console.log(detached());                            // Output: 1

// ─── 8. EXTENDING BUILT-INS ──────────────────────────────────

class Stack extends Array {
  peek() {
    return this[this.length - 1];
  }
}
const st = Stack.from([1, 2, 3]);
console.log(st.peek(), st instanceof Array);  // Output: 3 true
console.log(st.map((n) => n * 2) instanceof Stack); // Output: true (species)

// ─── 9. CLASS EXPRESSIONS & MIXINS ───────────────────────────

const Serializable = (Base) =>
  class extends Base {
    serialize() {
      return JSON.stringify(this);
    }
  };
const Timestamped = (Base) =>
  class extends Base {
    createdAt = "2025-01-01";
  };
class Note extends Serializable(Timestamped(Object)) {
  constructor(text) {
    super();
    this.text = text;
  }
}
console.log(new Note("hi").serialize()); // Output: {"createdAt":"2025-01-01","text":"hi"}

// ─── 10. CLASS HOISTING (TDZ) ────────────────────────────────

try {
  new Later();
} catch (e) {
  console.log(e.constructor.name); // Output: ReferenceError
}
class Later {}
