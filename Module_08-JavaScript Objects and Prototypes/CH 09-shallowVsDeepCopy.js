/*
 * ============================================================
 *  CH 09 - Copying: Shallow vs Deep (structuredClone & friends)
 * ============================================================
 *
 *  THEORY:
 *  -------
 *  ASSIGNMENT copies the REFERENCE → both names point to one object.
 *  SHALLOW COPY creates a new top-level object, but nested objects are
 *               still SHARED.
 *  DEEP COPY    recursively copies everything → fully independent.
 *
 *    original ──► { a: 1, nested ─┐ }
 *    shallow  ──► { a: 1, nested ─┤ }      (same nested object!)
 *                                 └──► { b: 2 }
 *
 *  TECHNIQUES:
 *  ┌────────────────────────────┬────────┬─────────────────────────────┐
 *  │ Technique                  │ Depth  │ Caveats                     │
 *  ├────────────────────────────┼────────┼─────────────────────────────┤
 *  │ { ...obj } / [...arr]      │ shallow│ own enumerable props only   │
 *  │ Object.assign({}, obj)     │ shallow│ triggers setters on target  │
 *  │ arr.slice() / Array.from   │ shallow│                             │
 *  │ JSON.parse(JSON.stringify) │ deep   │ loses Date, Map, Set,       │
 *  │                            │        │ undefined, fns; no cycles   │
 *  │ structuredClone(obj)       │ deep   │ handles Date/Map/Set/cycles │
 *  │                            │        │ NO functions, DOM nodes,    │
 *  │                            │        │ class prototypes are lost   │
 *  │ custom recursive clone     │ deep   │ you control everything      │
 *  └────────────────────────────┴────────┴─────────────────────────────┘
 *
 *  KEY POINTS:
 *  -----------
 *  - Immutable updates (React/Redux) only copy the PATH you change —
 *    deep-cloning the whole state on every update is wasteful.
 *  - structuredClone is available in browsers, Node 17+, Deno, Bun.
 * ============================================================
 */

// ─── 1. ASSIGNMENT IS NOT A COPY ─────────────────────────────

const original = { a: 1, nested: { b: 2 } };
const sameRef = original;
sameRef.a = 100;
console.log(original.a); // Output: 100
original.a = 1;

// ─── 2. SHALLOW COPY ─────────────────────────────────────────

const shallow = { ...original };
shallow.a = 2;            // top-level: independent
shallow.nested.b = 99;    // nested: SHARED
console.log(original.a, original.nested.b); // Output: 1 99
console.log(shallow.nested === original.nested); // Output: true
original.nested.b = 2;

// Arrays of objects — the same problem
const users = [{ name: "A" }, { name: "B" }];
const usersCopy = [...users];
usersCopy[0].name = "Changed";
console.log(users[0].name); // Output: Changed

// ─── 3. JSON ROUND-TRIP (lossy) ──────────────────────────────

const complex = {
  date: new Date("2025-01-01T00:00:00Z"),
  set: new Set([1, 2]),
  undef: undefined,
  fn() {},
  nested: { deep: { value: 1 } },
};
const jsonCopy = JSON.parse(JSON.stringify(complex));
console.log(typeof jsonCopy.date);         // Output: string
console.log(jsonCopy.set);                 // Output: {}
console.log("undef" in jsonCopy, "fn" in jsonCopy); // Output: false false
console.log(jsonCopy.nested.deep.value);   // Output: 1

// ─── 4. structuredClone (recommended) ────────────────────────

const data = {
  date: new Date("2025-01-01T00:00:00Z"),
  map: new Map([["k", { v: 1 }]]),
  set: new Set([1, 2]),
  nested: { list: [1, [2, 3]] },
};
data.self = data; // circular reference — handled!

const clone = structuredClone(data);
console.log(clone.date instanceof Date, clone.map.get("k").v); // Output: true 1
console.log(clone.self === clone);                 // Output: true (cycle preserved)
console.log(clone.nested.list[1] === data.nested.list[1]); // Output: false (deep)

// Limitations
try {
  structuredClone({ fn() {} });
} catch (e) {
  console.log(e.name); // Output: DataCloneError
}
class Point {
  constructor(x) { this.x = x; }
  getX() { return this.x; }
}
const pClone = structuredClone(new Point(5));
console.log(pClone.x, pClone instanceof Point, typeof pClone.getX); // Output: 5 false undefined

// ─── 5. CUSTOM DEEP CLONE (interview classic) ────────────────

function deepClone(value, seen = new WeakMap()) {
  if (value === null || typeof value !== "object") return value; // primitives & functions
  if (seen.has(value)) return seen.get(value);                   // cycles

  if (value instanceof Date) return new Date(value);
  if (value instanceof RegExp) return new RegExp(value.source, value.flags);
  if (value instanceof Map) {
    const m = new Map();
    seen.set(value, m);
    value.forEach((v, k) => m.set(deepClone(k, seen), deepClone(v, seen)));
    return m;
  }
  if (value instanceof Set) {
    const s = new Set();
    seen.set(value, s);
    value.forEach((v) => s.add(deepClone(v, seen)));
    return s;
  }

  // Arrays & plain/class objects — keep the prototype!
  const out = Array.isArray(value) ? [] : Object.create(Object.getPrototypeOf(value));
  seen.set(value, out);
  for (const key of Reflect.ownKeys(value)) {
    out[key] = deepClone(value[key], seen);
  }
  return out;
}

const pt = deepClone(new Point(7));
console.log(pt.getX(), pt instanceof Point); // Output: 7 true

const cyc = { name: "root", children: [] };
cyc.children.push({ parent: cyc });
const cycClone = deepClone(cyc);
console.log(cycClone.children[0].parent === cycClone); // Output: true

// ─── 6. IMMUTABLE UPDATES — COPY ONLY THE PATH ───────────────

const state = {
  user: { profile: { name: "Ira", city: "Pune" }, prefs: { theme: "dark" } },
  posts: [{ id: 1 }],
};
const nextState = {
  ...state,
  user: {
    ...state.user,
    profile: { ...state.user.profile, city: "Goa" },
  },
};
console.log(nextState.user.profile.city, state.user.profile.city); // Output: Goa Pune
console.log(nextState.user.prefs === state.user.prefs);            // Output: true (untouched branch reused)
console.log(nextState.posts === state.posts);                      // Output: true

// ─── 7. ARRAY IMMUTABLE HELPERS (ES2023) ─────────────────────

const nums = [3, 1, 2];
console.log(nums.toSorted(), nums.toReversed(), nums.with(0, 9)); // Output: [ 1, 2, 3 ] [ 2, 1, 3 ] [ 9, 1, 2 ]
console.log(nums.toSpliced(1, 1));                                // Output: [ 3, 2 ]
console.log(nums);                                                // Output: [ 3, 1, 2 ] (untouched)
