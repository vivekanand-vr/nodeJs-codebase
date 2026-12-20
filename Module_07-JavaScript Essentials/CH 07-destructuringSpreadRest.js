/*
 * ============================================================
 *  CH 07 - Destructuring, Spread & Rest
 * ============================================================
 *
 *  THEORY:
 *  -------
 *  DESTRUCTURING unpacks values from arrays (by POSITION) or objects
 *  (by KEY) into variables.
 *
 *  SPREAD (...) EXPANDS an iterable/object into individual elements:
 *    [...arr], {...obj}, fn(...args)
 *
 *  REST (...) COLLECTS the remaining items into an array/object:
 *    function f(...args), const [a, ...others] = arr, const {x, ...rest} = obj
 *
 *  Same syntax, opposite direction:
 *   ┌─────────┬───────────────────────────────┬──────────────────┐
 *   │         │ Where it appears              │ Effect           │
 *   ├─────────┼───────────────────────────────┼──────────────────┤
 *   │ Spread  │ right side / call arguments   │ expands          │
 *   │ Rest    │ left side / parameter list    │ collects         │
 *   └─────────┴───────────────────────────────┴──────────────────┘
 *
 *  KEY POINTS:
 *  -----------
 *  - Default values apply only when the value is `undefined` (not null).
 *  - Destructuring null/undefined throws TypeError.
 *  - Object spread copies OWN ENUMERABLE props only (shallow).
 *  - Rest must be the LAST element.
 * ============================================================
 */

// ─── 1. ARRAY DESTRUCTURING ──────────────────────────────────

const rgb = [255, 128, 0];
const [red, green, blue] = rgb;
console.log(red, green, blue); // Output: 255 128 0

const [first, , third] = ["a", "b", "c"]; // skip with a hole
console.log(first, third);                // Output: a c

// Swap without a temp variable
let x = 1, y = 2;
[x, y] = [y, x];
console.log(x, y); // Output: 2 1

// ─── 2. OBJECT DESTRUCTURING ─────────────────────────────────

const user = { id: 1, name: "Meera", city: "Pune" };
const { name, city } = user;
console.log(name, city); // Output: Meera Pune

// Rename
const { id: userId } = user;
console.log(userId); // Output: 1

// ─── 3. DEFAULT VALUES ───────────────────────────────────────

const { role = "viewer", city: town = "Unknown" } = user;
console.log(role, town); // Output: viewer Pune

const [p = 10, q = 20] = [undefined, null];
console.log(p, q); // Output: 10 null — default NOT used for null

// ─── 4. NESTED DESTRUCTURING ─────────────────────────────────

const order = {
  orderId: "A1",
  customer: { profile: { email: "m@x.com" } },
  items: [{ sku: "K1", qty: 2 }],
};
const {
  customer: { profile: { email } },
  items: [{ sku }],
} = order;
console.log(email, sku); // Output: m@x.com K1

// ─── 5. REST IN DESTRUCTURING ────────────────────────────────

const [head, ...tail] = [1, 2, 3, 4];
console.log(head, tail); // Output: 1 [ 2, 3, 4 ]

// Remove a field immutably (great for stripping passwords)
const dbUser = { id: 2, email: "a@b.com", password: "hash" };
const { password, ...safeUser } = dbUser;
console.log(safeUser); // Output: { id: 2, email: 'a@b.com' }

// ─── 6. FUNCTION PARAMETERS ──────────────────────────────────

// "Options object" pattern with defaults — common in Node APIs
function createServer({ port = 3000, host = "localhost", ...extra } = {}) {
  return `${host}:${port} ${JSON.stringify(extra)}`;
}
console.log(createServer({ port: 8080, tls: true })); // Output: localhost:8080 {"tls":true}
console.log(createServer());                          // Output: localhost:3000 {}

// Destructuring in loops / callbacks
const entries = Object.entries({ a: 1, b: 2 });
for (const [key, value] of entries) console.log(key, value);
// Output: a 1
//         b 2
console.log([{ n: 1 }, { n: 2 }].map(({ n }) => n * 10)); // Output: [ 10, 20 ]

// ─── 7. REST PARAMETERS ──────────────────────────────────────

function sum(label, ...nums) {
  return `${label}: ${nums.reduce((t, n) => t + n, 0)}`;
}
console.log(sum("total", 1, 2, 3)); // Output: total: 6

// ─── 8. SPREAD WITH ARRAYS & CALLS ───────────────────────────

const base = [1, 2];
console.log([0, ...base, 3]);          // Output: [ 0, 1, 2, 3 ]
console.log(Math.max(...[5, 9, 3]));   // Output: 9
console.log([..."hey"]);               // Output: [ 'h', 'e', 'y' ]
console.log([...new Set([1, 1, 2])]);  // Output: [ 1, 2 ] (dedupe)

// ─── 9. SPREAD WITH OBJECTS ──────────────────────────────────

const defaults = { theme: "dark", lang: "en" };
const prefs = { lang: "hi" };
console.log({ ...defaults, ...prefs }); // Output: { theme: 'dark', lang: 'hi' }

// Immutable update (React/Redux style)
const state = { user: { name: "A", age: 30 }, loading: false };
const next = { ...state, user: { ...state.user, age: 31 } };
console.log(state.user.age, next.user.age);  // Output: 30 31
console.log(state.user === next.user);       // Output: false

// Conditional properties
const includeAdmin = false;
console.log({ a: 1, ...(includeAdmin && { admin: true }) }); // Output: { a: 1 }

// ─── 10. GOTCHAS ─────────────────────────────────────────────

try {
  const { a } = null;
} catch (e) {
  console.log(e.name); // Output: TypeError
}

// Destructuring into existing variables needs parentheses for objects
let k1, k2;
({ k1, k2 } = { k1: "one", k2: "two" });
console.log(k1, k2); // Output: one two

// Spread is SHALLOW
const nested = { inner: { v: 1 } };
const clone = { ...nested };
clone.inner.v = 2;
console.log(nested.inner.v); // Output: 2
