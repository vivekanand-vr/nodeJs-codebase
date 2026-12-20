/*
 * ============================================================
 *  CH 09 - JSON: stringify & parse in Depth
 * ============================================================
 *
 *  THEORY:
 *  -------
 *  JSON (JavaScript Object Notation) is a TEXT format for data exchange.
 *  It is a SUBSET of JS literal syntax with stricter rules:
 *   - keys MUST be double-quoted strings
 *   - strings use double quotes only
 *   - no trailing commas, no comments
 *   - values: string, number, boolean, null, object, array
 *     (NO undefined, functions, Symbol, BigInt, Date, Map, Set, NaN)
 *
 *  JSON.stringify(value, replacer?, space?)
 *  JSON.parse(text, reviver?)
 *
 *  WHAT stringify DOES WITH "UNSUPPORTED" VALUES:
 *  ┌──────────────────────────┬──────────────────┬──────────────────┐
 *  │ Value                    │ As object prop   │ In an array      │
 *  ├──────────────────────────┼──────────────────┼──────────────────┤
 *  │ undefined/function/Symbol│ key OMITTED      │ becomes null     │
 *  │ NaN / Infinity           │ null             │ null             │
 *  │ Date                     │ ISO string (toJSON)                 │
 *  │ Map / Set                │ {} (no enumerable own props)        │
 *  │ BigInt                   │ TypeError                           │
 *  │ Circular reference       │ TypeError                           │
 *  └──────────────────────────┴─────────────────────────────────────┘
 *
 *  KEY POINTS:
 *  -----------
 *  - JSON.parse(JSON.stringify(x)) is a lossy deep clone → prefer
 *    structuredClone().
 *  - An object's toJSON() method controls its serialised form.
 *  - Always wrap JSON.parse of external input in try/catch.
 * ============================================================
 */

// ─── 1. BASIC ROUND-TRIP ─────────────────────────────────────

const user = { id: 1, name: "Kiran", tags: ["admin"], active: true, manager: null };
const json = JSON.stringify(user);
console.log(json);           // Output: {"id":1,"name":"Kiran","tags":["admin"],"active":true,"manager":null}
console.log(typeof json);    // Output: string
const back = JSON.parse(json);
console.log(back.tags[0]);   // Output: admin
console.log(back === user);  // Output: false (brand-new object)

// ─── 2. PRETTY PRINTING (space) ──────────────────────────────

console.log(JSON.stringify({ a: 1, b: [1, 2] }, null, 2));
// Output:
// {
//   "a": 1,
//   "b": [
//     1,
//     2
//   ]
// }

// ─── 3. LOSSY VALUES ─────────────────────────────────────────

const weird = {
  u: undefined,
  f() {},
  s: Symbol("x"),
  n: NaN,
  inf: Infinity,
  d: new Date(Date.UTC(2025, 0, 15)),
  m: new Map([["k", 1]]),
  arr: [undefined, () => {}, NaN],
};
console.log(JSON.stringify(weird));
// Output: {"n":null,"inf":null,"d":"2025-01-15T00:00:00.000Z","m":{},"arr":[null,null,null]}

console.log(JSON.stringify(undefined)); // Output: undefined (not a string!)
console.log(JSON.stringify("hi"));      // Output: "hi"

try {
  JSON.stringify({ big: 10n });
} catch (e) {
  console.log(e.name); // Output: TypeError
}

// ─── 4. REPLACER: ARRAY (whitelist) & FUNCTION ───────────────

const account = { id: 9, email: "x@y.com", password: "secret", balance: 10n };
console.log(JSON.stringify(account, ["id", "email"])); // Output: {"id":9,"email":"x@y.com"}

const replacer = (key, value) => {
  if (key === "password") return undefined;               // drop it
  if (typeof value === "bigint") return value.toString(); // make it serialisable
  return value;
};
console.log(JSON.stringify(account, replacer)); // Output: {"id":9,"email":"x@y.com","balance":"10"}

// ─── 5. toJSON() — CUSTOM SERIALISATION ──────────────────────

class Money {
  constructor(cents, currency) {
    this.cents = cents;
    this.currency = currency;
  }
  toJSON() {
    return `${(this.cents / 100).toFixed(2)} ${this.currency}`;
  }
}
console.log(JSON.stringify({ price: new Money(4999, "INR") })); // Output: {"price":"49.99 INR"}

// ─── 6. REVIVER — RESTORE TYPES ON PARSE ─────────────────────

const payload = '{"createdAt":"2025-01-15T00:00:00.000Z","count":"42"}';
const revived = JSON.parse(payload, (key, value) => {
  if (key === "createdAt") return new Date(value);
  if (key === "count") return Number(value);
  return value;
});
console.log(revived.createdAt instanceof Date, revived.count + 1); // Output: true 43

// ─── 7. SERIALISING Map / Set ────────────────────────────────

const roles = new Map([["alice", "admin"], ["bob", "user"]]);
const roleJson = JSON.stringify(Object.fromEntries(roles));
console.log(roleJson);                                   // Output: {"alice":"admin","bob":"user"}
console.log(new Map(Object.entries(JSON.parse(roleJson))).get("bob")); // Output: user
console.log(JSON.stringify([...new Set([1, 2, 2])]));    // Output: [1,2]

// ─── 8. CIRCULAR REFERENCES ──────────────────────────────────

const node = { name: "root" };
node.self = node;
try {
  JSON.stringify(node);
} catch (e) {
  console.log(e.name); // Output: TypeError (Converting circular structure to JSON)
}

// Fix: a replacer that tracks seen objects
function safeStringify(value) {
  const seen = new WeakSet();
  return JSON.stringify(value, (k, v) => {
    if (typeof v === "object" && v !== null) {
      if (seen.has(v)) return "[Circular]";
      seen.add(v);
    }
    return v;
  });
}
console.log(safeStringify(node)); // Output: {"name":"root","self":"[Circular]"}

// ─── 9. SAFE PARSING OF UNTRUSTED INPUT ──────────────────────

function safeParse(text, fallback = null) {
  try {
    return JSON.parse(text);
  } catch {
    return fallback;
  }
}
console.log(safeParse("{bad}", {}));   // Output: {}
console.log(safeParse("[1,2]"));       // Output: [ 1, 2 ]

// ─── 10. DEEP CLONE: JSON vs structuredClone ─────────────────

const original = { when: new Date(0), list: new Set([1]), nested: { x: 1 } };
const jsonClone = JSON.parse(JSON.stringify(original));
const realClone = structuredClone(original);
console.log(typeof jsonClone.when, jsonClone.list);         // Output: string {}
console.log(realClone.when instanceof Date, realClone.list); // Output: true Set(1) { 1 }
