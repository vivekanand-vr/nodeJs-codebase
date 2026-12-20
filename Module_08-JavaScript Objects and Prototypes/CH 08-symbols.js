/*
 * ============================================================
 *  CH 08 - Symbols
 * ============================================================
 *
 *  THEORY:
 *  -------
 *  Symbol is a primitive type (ES6) whose every value is UNIQUE.
 *  Main uses:
 *   1. Collision-free property keys (library metadata on user objects)
 *   2. "Hidden-ish" properties — skipped by for...in, Object.keys and
 *      JSON.stringify (but NOT truly private: Reflect.ownKeys sees them)
 *   3. WELL-KNOWN SYMBOLS — hooks that customise built-in behaviour
 *
 *  CREATING SYMBOLS:
 *  ┌──────────────────────┬────────────────────────────────────────┐
 *  │ Symbol("desc")       │ new unique symbol (desc is a label)    │
 *  │ Symbol.for("key")    │ global registry — same key → same sym  │
 *  │ Symbol.keyFor(sym)   │ registry key of a global symbol        │
 *  └──────────────────────┴────────────────────────────────────────┘
 *
 *  WELL-KNOWN SYMBOLS (see Module_09 CH 07 for deep dive):
 *   Symbol.iterator, Symbol.asyncIterator, Symbol.toPrimitive,
 *   Symbol.toStringTag, Symbol.hasInstance, Symbol.species ...
 *
 *  KEY POINTS:
 *  -----------
 *  - `new Symbol()` throws — Symbol is not a constructor.
 *  - Symbols do not implicitly convert to strings ("" + sym → TypeError)
 *    but String(sym) and sym.description work.
 * ============================================================
 */

// ─── 1. UNIQUENESS ───────────────────────────────────────────

const s1 = Symbol("id");
const s2 = Symbol("id");
console.log(s1 === s2);             // Output: false
console.log(typeof s1);             // Output: symbol
console.log(s1.description);        // Output: id
console.log(s1.toString());         // Output: Symbol(id)

try {
  new Symbol();
} catch (e) {
  console.log(e.constructor.name);  // Output: TypeError
}

// ─── 2. SYMBOLS AS PROPERTY KEYS ─────────────────────────────

const ID = Symbol("id");
const user = { name: "Tara", [ID]: 123 };
console.log(user[ID]);                          // Output: 123
console.log(Object.keys(user));                 // Output: [ 'name' ]
console.log(JSON.stringify(user));              // Output: {"name":"Tara"}
for (const k in user) console.log("for-in:", k); // Output: for-in: name
console.log(Object.getOwnPropertySymbols(user)); // Output: [ Symbol(id) ]
console.log(Reflect.ownKeys(user));             // Output: [ 'name', Symbol(id) ]

// ─── 3. AVOIDING NAME COLLISIONS ─────────────────────────────

// Two libraries both want to tag the same object with "metadata":
const libA = Symbol("metadata");
const libB = Symbol("metadata");
const shared = {};
shared[libA] = "from A";
shared[libB] = "from B";
console.log(shared[libA], shared[libB]); // Output: from A from B (no clash)

// ─── 4. GLOBAL REGISTRY ──────────────────────────────────────

const g1 = Symbol.for("app.session");
const g2 = Symbol.for("app.session");
console.log(g1 === g2);              // Output: true
console.log(Symbol.keyFor(g1));      // Output: app.session
console.log(Symbol.keyFor(s1));      // Output: undefined (not registered)

// ─── 5. CONVERSION RULES ─────────────────────────────────────

try {
  console.log("key: " + s1);
} catch (e) {
  console.log(e.constructor.name);   // Output: TypeError
}
console.log(`key: ${String(s1)}`);   // Output: key: Symbol(id)
console.log(Boolean(s1), !!s1);      // Output: true true

// ─── 6. SYMBOL-BASED "ENUM" ──────────────────────────────────

const Level = Object.freeze({
  DEBUG: Symbol("debug"),
  ERROR: Symbol("error"),
});
function log(level, msg) {
  switch (level) {
    case Level.DEBUG: return `[debug] ${msg}`;
    case Level.ERROR: return `[ERROR] ${msg}`;
    default: return "unknown level";
  }
}
console.log(log(Level.ERROR, "disk full")); // Output: [ERROR] disk full
console.log(log("error", "disk full"));     // Output: unknown level (strings can't impersonate)

// ─── 7. WELL-KNOWN: Symbol.iterator ──────────────────────────

const range = {
  from: 1,
  to: 4,
  *[Symbol.iterator]() {
    for (let i = this.from; i <= this.to; i++) yield i;
  },
};
console.log([...range]); // Output: [ 1, 2, 3, 4 ]

// ─── 8. WELL-KNOWN: Symbol.toPrimitive ───────────────────────

const money = {
  amount: 250,
  [Symbol.toPrimitive](hint) {
    return hint === "number" ? this.amount : `₹${this.amount}`;
  },
};
console.log(+money, `${money}`, money * 2); // Output: 250 ₹250 500

// ─── 9. WELL-KNOWN: Symbol.toStringTag ───────────────────────

class Queue {
  get [Symbol.toStringTag]() {
    return "Queue";
  }
}
console.log(Object.prototype.toString.call(new Queue())); // Output: [object Queue]

// ─── 10. WELL-KNOWN: Symbol.hasInstance ──────────────────────

class Even {
  static [Symbol.hasInstance](n) {
    return Number.isInteger(n) && n % 2 === 0;
  }
}
console.log(4 instanceof Even, 5 instanceof Even); // Output: true false
