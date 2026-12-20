/*
 * ============================================================
 *  CH 01 - The `this` Keyword
 * ============================================================
 *
 *  THEORY:
 *  -------
 *  `this` is decided at CALL TIME by HOW a function is called — not
 *  where it is written. (Arrow functions are the exception: they have
 *  no own `this` and use the `this` of the surrounding scope.)
 *
 *  THE BINDING RULES (highest priority first):
 *  ┌───┬──────────────────────┬─────────────────────────┬──────────────────┐
 *  │ # │ Rule                 │ Call looks like         │ this =           │
 *  ├───┼──────────────────────┼─────────────────────────┼──────────────────┤
 *  │ 1 │ new binding          │ new Foo()               │ the new object   │
 *  │ 2 │ explicit binding     │ fn.call(o) / apply/bind │ o                │
 *  │ 3 │ implicit binding     │ obj.fn()                │ obj (left of dot)│
 *  │ 4 │ default binding      │ fn()                    │ undefined(strict)│
 *  │   │                      │                         │ globalThis(sloppy│
 *  │ ★ │ arrow function       │ any                     │ lexical (outer)  │
 *  └───┴──────────────────────┴─────────────────────────┴──────────────────┘
 *
 *  TOP-LEVEL `this`:
 *   - Browser script: window    - ES module: undefined
 *   - Node CommonJS file: module.exports ({})
 *
 *  KEY POINTS:
 *  -----------
 *  - "Losing this": extracting a method (const f = obj.method) and
 *    calling f() → default binding.
 *  - Callbacks (setTimeout, array methods, event handlers) call your
 *    function WITHOUT your object → this is lost.
 *  - Fixes: arrow function, .bind(), or class field arrow methods.
 *  - Arrow functions should NOT be used as object methods that need
 *    the object as `this`.
 * ============================================================
 */

"use strict";

// ─── 1. IMPLICIT BINDING — the object left of the dot ────────

const user = {
  name: "Anya",
  greet() {
    return `Hi, I'm ${this.name}`;
  },
};
console.log(user.greet()); // Output: Hi, I'm Anya

// Nested: only the LAST object before the call matters
const company = { name: "Acme", ceo: { name: "Zed", greet: user.greet } };
console.log(company.ceo.greet()); // Output: Hi, I'm Zed

// ─── 2. DEFAULT BINDING — plain function call ────────────────

function whoAmI() {
  return this;
}
console.log(whoAmI()); // Output: undefined (strict mode)

// ─── 3. LOSING `this` — method extraction ────────────────────

const greet = user.greet;
try {
  greet();
} catch (e) {
  console.log(e.constructor.name); // Output: TypeError (Cannot read properties of undefined)
}

// ─── 4. EXPLICIT BINDING — call / apply / bind ───────────────

function introduce(greeting, punct) {
  return `${greeting}, ${this.name}${punct}`;
}
const dev = { name: "Kai" };
console.log(introduce.call(dev, "Hello", "!"));   // Output: Hello, Kai!
console.log(introduce.apply(dev, ["Hey", "?"]));  // Output: Hey, Kai?
const boundIntro = introduce.bind(dev, "Yo");
console.log(boundIntro("."));                      // Output: Yo, Kai.

// A bound function can't be re-bound
console.log(boundIntro.call({ name: "Other" }, "~")); // Output: Yo, Kai~

// ─── 5. new BINDING ──────────────────────────────────────────

function Person(name) {
  this.name = name; // `this` is the freshly created object
}
const p = new Person("Lia");
console.log(p.name); // Output: Lia

// new beats bind:
const BoundPerson = Person.bind({ name: "ignored" });
console.log(new BoundPerson("Neo").name); // Output: Neo

// ─── 6. ARROW FUNCTIONS — lexical `this` ─────────────────────

const timer = {
  seconds: 0,
  startClassic() {
    // A regular function callback would get this = undefined
    [1, 2].forEach(function () {
      // this.seconds++ → TypeError in strict mode
    });
  },
  startArrow() {
    [1, 2, 3].forEach(() => this.seconds++); // arrow uses startArrow's `this`
    return this.seconds;
  },
};
console.log(timer.startArrow()); // Output: 3

// Arrow as a METHOD — a mistake:
const badObj = {
  name: "bad",
  getName: () => typeof this, // `this` here is the module scope, not badObj
};
console.log(badObj.getName()); // Output: object (module.exports in CommonJS — not badObj!)

// ─── 7. `this` IN CALLBACKS (setTimeout) ─────────────────────

class Counter {
  count = 0;
  incrementLater() {
    setTimeout(() => {
      this.count++; // arrow → this = the instance
      console.log("count after timeout:", this.count);
    }, 0);
  }
}
new Counter().incrementLater(); // Output (later): count after timeout: 1

// ─── 8. CLASS METHODS PASSED AS CALLBACKS ────────────────────

class Button {
  label = "Save";
  // Prototype method — loses `this` when passed around
  handleClickMethod() {
    return this?.label;
  }
  // Class-field arrow — bound per instance (common React pattern)
  handleClickArrow = () => this.label;
}
const btn = new Button();
const cb1 = btn.handleClickMethod;
const cb2 = btn.handleClickArrow;
console.log(cb1()); // Output: undefined
console.log(cb2()); // Output: Save

// ─── 9. `this` WITH ARRAY METHODS' thisArg ───────────────────

const multiplier = { factor: 3 };
console.log(
  [1, 2].map(function (n) {
    return n * this.factor;
  }, multiplier) // second arg sets `this`
); // Output: [ 3, 6 ]

// ─── 10. QUIZ — PREDICT EACH OUTPUT ──────────────────────────

const obj = {
  val: 42,
  regular() { return this.val; },
  arrow: () => this?.val,
  nested() {
    const inner = () => this.val;
    return inner();
  },
};
console.log(obj.regular());                 // Output: 42
console.log(obj.arrow());                   // Output: undefined
console.log(obj.nested());                  // Output: 42
console.log((0, obj.regular)?.call({ val: 7 })); // Output: 7
