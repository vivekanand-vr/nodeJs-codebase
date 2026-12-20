/*
 * ============================================================
 *  CH 06 - Objects: The Basics
 * ============================================================
 *
 *  THEORY:
 *  -------
 *  An object is a collection of key → value pairs (properties).
 *  Keys are strings or Symbols (numbers are converted to strings).
 *  Values can be anything, including functions (then called methods).
 *
 *  PROPERTY ACCESS:
 *   obj.key        → key must be a valid identifier, known in advance
 *   obj["my-key"]  → any string, or a dynamic expression
 *
 *  PROPERTY ORDER (for keys/entries/JSON/for...in):
 *   1. integer-like keys in ascending numeric order
 *   2. string keys in insertion order
 *   3. symbol keys in insertion order (only via getOwnPropertySymbols)
 *
 *  STATIC HELPERS:
 *  ┌──────────────────────────┬──────────────────────────────────────┐
 *  │ Object.keys(o)           │ own enumerable string keys           │
 *  │ Object.values(o)         │ their values                         │
 *  │ Object.entries(o)        │ [key, value] pairs                   │
 *  │ Object.fromEntries(arr)  │ pairs → object (inverse of entries)  │
 *  │ Object.assign(t, ...s)   │ shallow copy sources into target     │
 *  │ Object.hasOwn(o, k)      │ own property check (ES2022)          │
 *  └──────────────────────────┴──────────────────────────────────────┘
 *
 *  KEY POINTS:
 *  -----------
 *  - Objects are compared and assigned BY REFERENCE.
 *  - Reading a missing key gives undefined (no error).
 *  - `in` checks the prototype chain; Object.hasOwn checks own props only.
 * ============================================================
 */

// ─── 1. CREATING OBJECTS ─────────────────────────────────────

const user = {
  name: "Ravi",
  age: 28,
  "favourite-color": "yellow", // quoted key (not an identifier)
  greet() {                    // method shorthand
    return `Hi, I'm ${this.name}`;
  },
};
console.log(user.name, user["favourite-color"]); // Output: Ravi yellow
console.log(user.greet());                       // Output: Hi, I'm Ravi

// ─── 2. SHORTHAND & COMPUTED KEYS ────────────────────────────

const id = 7;
const role = "admin";
const field = "email";
const account = { id, role, [field]: "a@b.com", [`is_${role}`]: true };
console.log(account);
// Output: { id: 7, role: 'admin', email: 'a@b.com', is_admin: true }

// ─── 3. ADD, UPDATE, DELETE ──────────────────────────────────

const car = { brand: "Tata" };
car.model = "Nexon";       // add
car.brand = "TATA";        // update
delete car.model;          // delete
console.log(car);          // Output: { brand: 'TATA' }
console.log(car.missing);  // Output: undefined

// ─── 4. CHECKING FOR PROPERTIES ──────────────────────────────

const settings = { theme: undefined };
console.log("theme" in settings);           // Output: true
console.log(settings.theme !== undefined);  // Output: false (exists but undefined!)
console.log(Object.hasOwn(settings, "theme")); // Output: true
console.log("toString" in settings);        // Output: true  (inherited)
console.log(Object.hasOwn(settings, "toString")); // Output: false

// ─── 5. ITERATING ────────────────────────────────────────────

const scores = { maths: 90, science: 85 };
console.log(Object.keys(scores));    // Output: [ 'maths', 'science' ]
console.log(Object.values(scores));  // Output: [ 90, 85 ]
console.log(Object.entries(scores)); // Output: [ [ 'maths', 90 ], [ 'science', 85 ] ]

for (const [subject, score] of Object.entries(scores)) {
  console.log(`${subject}: ${score}`);
}
// Output: maths: 90
//         science: 85

// Transform an object: entries → map → fromEntries
const curved = Object.fromEntries(Object.entries(scores).map(([k, v]) => [k, v + 5]));
console.log(curved); // Output: { maths: 95, science: 90 }

// ─── 6. PROPERTY ORDER ───────────────────────────────────────

const ordered = { b: 1, 2: "two", a: 2, 1: "one" };
console.log(Object.keys(ordered)); // Output: [ '1', '2', 'b', 'a' ]

// ─── 7. KEYS ARE STRINGS ─────────────────────────────────────

const map = {};
map[1] = "number key";
console.log(map["1"]);             // Output: number key
const objKey = {};
map[objKey] = "object key";        // objKey → "[object Object]"
console.log(Object.keys(map));     // Output: [ '1', '[object Object]' ]
// → use a Map when you need non-string keys

// ─── 8. REFERENCE SEMANTICS ──────────────────────────────────

const p1 = { x: 1 };
const p2 = p1;          // same object
p2.x = 99;
console.log(p1.x);      // Output: 99
console.log({ x: 1 } === { x: 1 }); // Output: false (different objects)

// ─── 9. COPYING & MERGING (shallow) ──────────────────────────

const base = { a: 1, nested: { deep: true } };
const spreadCopy = { ...base, b: 2 };
const assignCopy = Object.assign({}, base, { c: 3 });
console.log(spreadCopy); // Output: { a: 1, nested: { deep: true }, b: 2 }
console.log(assignCopy); // Output: { a: 1, nested: { deep: true }, c: 3 }
spreadCopy.nested.deep = false;
console.log(base.nested.deep); // Output: false — nested objects are shared!

// Later keys win when merging
console.log({ ...{ a: 1, b: 1 }, ...{ b: 2 } }); // Output: { a: 1, b: 2 }

// ─── 10. OPTIONAL CHAINING & NULLISH DEFAULTS ────────────────

const response = { data: { user: null } };
console.log(response.data.user?.name);            // Output: undefined
console.log(response.data.user?.name ?? "Guest"); // Output: Guest
console.log(response.meta?.["page-count"]);        // Output: undefined
console.log(user.sayBye?.());                     // Output: undefined (no error)

// ─── 11. GROUPING (ES2024) ───────────────────────────────────

const people = [
  { name: "A", dept: "eng" },
  { name: "B", dept: "ops" },
  { name: "C", dept: "eng" },
];
const byDept = Object.groupBy(people, (p) => p.dept);
console.log(Object.keys(byDept), byDept.eng.length); // Output: [ 'eng', 'ops' ] 2
