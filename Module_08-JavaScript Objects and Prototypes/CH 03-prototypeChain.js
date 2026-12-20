/*
 * ============================================================
 *  CH 03 - Prototypes & the Prototype Chain
 * ============================================================
 *
 *  THEORY:
 *  -------
 *  Every object has a hidden internal link [[Prototype]] to another
 *  object (or null). When you read a property that the object doesn't
 *  have, JS walks up this chain until it finds it or reaches null.
 *  This is PROTOTYPAL INHERITANCE — JS's native inheritance model.
 *
 *    myArr ──► Array.prototype ──► Object.prototype ──► null
 *    (own:     (map, filter,        (toString,
 *     0,1,     push, ...)            hasOwnProperty, ...)
 *     length)
 *
 *  THREE THINGS PEOPLE CONFUSE:
 *  ┌──────────────────────┬─────────────────────────────────────────┐
 *  │ [[Prototype]]        │ the internal link every object has      │
 *  │ obj.__proto__        │ legacy getter/setter for [[Prototype]]  │
 *  │ Object.getPrototypeOf│ the modern way to READ [[Prototype]]    │
 *  │ Fn.prototype         │ a normal property on FUNCTIONS: the     │
 *  │                      │ object that becomes [[Prototype]] of    │
 *  │                      │ instances created with `new Fn()`       │
 *  └──────────────────────┴─────────────────────────────────────────┘
 *
 *  KEY POINTS:
 *  -----------
 *  - READS walk the chain; WRITES create/update an OWN property
 *    (this "shadows" the inherited one).
 *  - Methods on prototypes are SHARED by all instances (memory efficient).
 *  - Object.create(proto) makes an object with a chosen prototype.
 *  - Object.create(null) makes a "dictionary" with no inherited keys.
 *  - Don't mutate built-in prototypes (Array.prototype) in real code.
 * ============================================================
 */

// ─── 1. PROPERTY LOOKUP WALKS THE CHAIN ──────────────────────

const animal = {
  eats: true,
  describe() {
    return `${this.name} eats: ${this.eats}`;
  },
};
const rabbit = Object.create(animal); // rabbit.[[Prototype]] = animal
rabbit.name = "Bunny";

console.log(rabbit.eats);         // Output: true   (found on animal)
console.log(rabbit.describe());   // Output: Bunny eats: true (this = rabbit)
console.log(Object.getPrototypeOf(rabbit) === animal); // Output: true
console.log(Object.hasOwn(rabbit, "eats"));            // Output: false

// ─── 2. WRITES SHADOW, THEY DON'T MODIFY THE PROTOTYPE ───────

rabbit.eats = false;              // creates an OWN property on rabbit
console.log(rabbit.eats, animal.eats); // Output: false true
delete rabbit.eats;               // remove own → inherited value visible again
console.log(rabbit.eats);         // Output: true

// ─── 3. SHARED STATE GOTCHA ──────────────────────────────────

const proto = { items: [] };      // reference type on the prototype!
const a = Object.create(proto);
const b = Object.create(proto);
a.items.push("oops");             // READ items (inherited) then mutate it
console.log(b.items);             // Output: [ 'oops' ]  — shared by everyone
// Rule: put DATA on instances, METHODS on prototypes.

// ─── 4. BUILT-IN CHAINS ──────────────────────────────────────

const arr = [1, 2];
console.log(Object.getPrototypeOf(arr) === Array.prototype);                   // Output: true
console.log(Object.getPrototypeOf(Array.prototype) === Object.prototype);      // Output: true
console.log(Object.getPrototypeOf(Object.prototype));                          // Output: null

function fn() {}
console.log(Object.getPrototypeOf(fn) === Function.prototype);                 // Output: true

// Primitives borrow from wrapper prototypes via boxing
console.log("abc".__proto__ === String.prototype);                             // Output: true

// ─── 5. MULTI-LEVEL CHAIN ────────────────────────────────────

const base = { greet() { return "hello from base"; } };
const middle = Object.create(base, { level: { value: "middle", enumerable: true } });
const leaf = Object.create(middle);
console.log(leaf.greet(), leaf.level); // Output: hello from base middle

// Walk the chain manually
function chainOf(obj) {
  const names = [];
  let cur = obj;
  while (cur) {
    names.push(cur === base ? "base" : cur === middle ? "middle" : cur === leaf ? "leaf" : cur === Object.prototype ? "Object.prototype" : "?");
    cur = Object.getPrototypeOf(cur);
  }
  return names.join(" → ") + " → null";
}
console.log(chainOf(leaf)); // Output: leaf → middle → base → Object.prototype → null

// ─── 6. `in` vs hasOwn vs for...in ───────────────────────────

console.log("greet" in leaf, Object.hasOwn(leaf, "greet")); // Output: true false
leaf.own = 1;
const forInKeys = [];
for (const k in leaf) forInKeys.push(k);   // includes ENUMERABLE inherited keys
console.log(forInKeys);                    // Output: [ 'own', 'level', 'greet' ]
console.log(Object.keys(leaf));            // Output: [ 'own' ] (own only)

// ─── 7. Object.create(null) — PURE DICTIONARIES ──────────────

const dict = Object.create(null);
dict.toString = "safe key";
console.log(dict.toString);        // Output: safe key
console.log("hasOwnProperty" in dict); // Output: false — no inherited baggage

// ─── 8. SETTING PROTOTYPES ───────────────────────────────────

const canFly = { fly() { return `${this.name} flies`; } };
const bird = { name: "Tweety" };
Object.setPrototypeOf(bird, canFly); // works, but slow — prefer Object.create
console.log(bird.fly()); // Output: Tweety flies

// ─── 9. PROTOTYPE POLLUTION (security!) ──────────────────────

// Naive deep-merge of untrusted JSON can modify Object.prototype:
function unsafeMerge(target, src) {
  for (const key in src) {
    if (typeof src[key] === "object" && src[key] !== null) {
      target[key] ??= {};
      unsafeMerge(target[key], src[key]);
    } else {
      target[key] = src[key];
    }
  }
  return target;
}
const evil = JSON.parse('{"__proto__": {"isAdmin": true}}');
unsafeMerge({}, evil);
console.log({}.isAdmin); // Output: true  😱 every object is now "admin"
delete Object.prototype.isAdmin;

// Fix: skip dangerous keys (or use Object.create(null) / Map / schema validation)
const BLOCKED = new Set(["__proto__", "constructor", "prototype"]);
function safeMerge(target, src) {
  for (const key of Object.keys(src)) {
    if (BLOCKED.has(key)) continue;
    const v = src[key];
    target[key] = typeof v === "object" && v !== null ? safeMerge(target[key] ?? {}, v) : v;
  }
  return target;
}
safeMerge({}, evil);
console.log({}.isAdmin); // Output: undefined

// ─── 10. PERFORMANCE NOTE ────────────────────────────────────

// Methods on the prototype are created ONCE and shared:
const protoMethods = { speak() { return "hi"; } };
const x = Object.create(protoMethods);
const y = Object.create(protoMethods);
console.log(x.speak === y.speak); // Output: true
