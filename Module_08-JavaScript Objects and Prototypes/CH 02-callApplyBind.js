/*
 * ============================================================
 *  CH 02 - call, apply & bind (+ writing your own polyfills)
 * ============================================================
 *
 *  THEORY:
 *  -------
 *  Every function inherits three methods from Function.prototype that
 *  control `this` explicitly:
 *
 *  ┌──────────┬─────────────────────────────┬──────────────────────────┐
 *  │ Method   │ Signature                   │ Result                   │
 *  ├──────────┼─────────────────────────────┼──────────────────────────┤
 *  │ call     │ fn.call(thisArg, a, b)      │ invokes NOW              │
 *  │ apply    │ fn.apply(thisArg, [a, b])   │ invokes NOW (array args) │
 *  │ bind     │ fn.bind(thisArg, a)         │ returns a NEW function   │
 *  └──────────┴─────────────────────────────┴──────────────────────────┘
 *
 *  Mnemonic: Call = Commas, Apply = Array, Bind = Later.
 *
 *  USE CASES:
 *   - Borrowing methods (Array.prototype.slice.call(arguments))
 *   - Partial application (bind with preset arguments)
 *   - Fixing lost `this` for callbacks
 *
 *  KEY POINTS:
 *  -----------
 *  - In sloppy mode, thisArg null/undefined → globalThis; primitives are
 *    boxed. In strict mode thisArg is passed as-is.
 *  - bind() is permanent: rebinding or call() can't change it; only
 *    `new` overrides it.
 *  - Arrow functions ignore thisArg entirely.
 * ============================================================
 */

"use strict";

// ─── 1. call ─────────────────────────────────────────────────

function describe(city, country) {
  return `${this.name} lives in ${city}, ${country}`;
}
const person = { name: "Isha" };
console.log(describe.call(person, "Mumbai", "India")); // Output: Isha lives in Mumbai, India

// ─── 2. apply ────────────────────────────────────────────────

console.log(describe.apply(person, ["Delhi", "India"])); // Output: Isha lives in Delhi, India
console.log(Math.max.apply(null, [3, 7, 2]));            // Output: 7 (pre-spread trick)

// ─── 3. bind ─────────────────────────────────────────────────

const describeIsha = describe.bind(person);
console.log(describeIsha("Goa", "India")); // Output: Isha lives in Goa, India

// Partial application: preset leading args
const describeIndian = describe.bind(person, undefined, "India");
console.log(describeIndian("Kochi")); // Output: Isha lives in undefined, India (args are positional!)
const inPune = describe.bind(person, "Pune");
console.log(inPune("India"));         // Output: Isha lives in Pune, India

// bound.name and length
console.log(inPune.name, inPune.length); // Output: bound describe 1

// ─── 4. METHOD BORROWING ─────────────────────────────────────

function toArray() {
  return Array.prototype.slice.call(arguments); // arguments is array-LIKE
}
console.log(toArray(1, 2, 3)); // Output: [ 1, 2, 3 ]

const arrayLike = { 0: "a", 1: "b", length: 2 };
console.log(Array.prototype.map.call(arrayLike, (s) => s.toUpperCase())); // Output: [ 'A', 'B' ]

// Accurate type checks
const typeOf = (v) => Object.prototype.toString.call(v).slice(8, -1);
console.log(typeOf([]), typeOf(null), typeOf(new Date())); // Output: Array Null Date

// ─── 5. FIXING CALLBACKS ─────────────────────────────────────

class Logger {
  constructor(prefix) {
    this.prefix = prefix;
    this.log = this.log.bind(this); // classic constructor binding
  }
  log(msg) {
    return `[${this.prefix}] ${msg}`;
  }
}
const { log } = new Logger("API");
console.log(log("ready")); // Output: [API] ready

// ─── 6. ARROWS IGNORE thisArg ────────────────────────────────

const arrow = () => typeof this;
console.log(arrow.call({ x: 1 })); // Output: object (module scope's this, not {x:1})

// ─── 7. POLYFILL: myCall ─────────────────────────────────────

Function.prototype.myCall = function (thisArg, ...args) {
  const ctx = thisArg ?? globalThis;
  const key = Symbol("fn");       // unique key: never clashes with real props
  ctx[key] = this;                // `this` is the function being called
  try {
    return ctx[key](...args);     // implicit binding does the work
  } finally {
    delete ctx[key];
  }
};
console.log(describe.myCall(person, "Agra", "India")); // Output: Isha lives in Agra, India

// ─── 8. POLYFILL: myApply ────────────────────────────────────

Function.prototype.myApply = function (thisArg, args = []) {
  return this.myCall(thisArg, ...args);
};
console.log(describe.myApply(person, ["Surat", "India"])); // Output: Isha lives in Surat, India

// ─── 9. POLYFILL: myBind (supports partials + new) ───────────

Function.prototype.myBind = function (thisArg, ...preset) {
  const original = this;
  function bound(...later) {
    // If called with `new`, ignore thisArg (new binding wins)
    const isNew = this instanceof bound;
    return original.apply(isNew ? this : thisArg, [...preset, ...later]);
  }
  bound.prototype = Object.create(original.prototype);
  return bound;
};

const myBound = describe.myBind(person, "Jaipur");
console.log(myBound("India")); // Output: Isha lives in Jaipur, India

function Point(x, y) {
  this.x = x;
  this.y = y;
}
const BoundPoint = Point.myBind(null, 10);
const pt = new BoundPoint(20);
console.log(pt.x, pt.y, pt instanceof Point); // Output: 10 20 true

// ─── 10. INTERVIEW: what does this print? ────────────────────

const counter = {
  count: 10,
  get() { return this.count; },
};
const g1 = counter.get.bind({ count: 1 });
const g2 = g1.bind({ count: 2 });
console.log(g1(), g2(), counter.get.call({ count: 3 })); // Output: 1 1 3
