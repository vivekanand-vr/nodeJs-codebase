/*
 * ============================================================
 *  CH 07 - Map, Set, WeakMap & WeakSet
 * ============================================================
 *
 *  THEORY:
 *  -------
 *  MAP — key/value collection where keys can be ANY type (objects,
 *        functions, NaN...). Remembers insertion order, has .size,
 *        is directly iterable, and is optimised for frequent add/delete.
 *  SET — collection of UNIQUE values (SameValueZero equality).
 *
 *  OBJECT vs MAP:
 *  ┌────────────────────┬──────────────────────┬─────────────────────┐
 *  │                    │ Object               │ Map                 │
 *  ├────────────────────┼──────────────────────┼─────────────────────┤
 *  │ Key types          │ string / symbol      │ anything            │
 *  │ Size               │ Object.keys().length │ .size               │
 *  │ Iteration          │ via Object.entries   │ for...of directly   │
 *  │ Inherited keys     │ yes (prototype)      │ none                │
 *  │ JSON support       │ native               │ manual              │
 *  │ Frequent add/del   │ slower               │ faster              │
 *  └────────────────────┴──────────────────────┴─────────────────────┘
 *
 *  WEAK VERSIONS (WeakMap / WeakSet):
 *   - keys must be OBJECTS (or non-registered symbols)
 *   - hold keys WEAKLY: if nothing else references the key, it can be
 *     garbage-collected along with its entry → no memory leaks
 *   - NOT iterable, no .size, no .clear()
 *   - Use for: caches keyed by objects, private data, "visited" marks
 *
 *  KEY POINTS:
 *  -----------
 *  - Set/Map use SameValueZero: NaN equals NaN, +0 equals -0.
 *  - Objects are compared by reference: {a:1} and {a:1} are 2 keys.
 *  - ES2025 adds Set methods: union, intersection, difference,
 *    symmetricDifference, isSubsetOf, isSupersetOf, isDisjointFrom.
 * ============================================================
 */

// ─── 1. MAP BASICS ───────────────────────────────────────────

const scores = new Map();
scores.set("alice", 90).set("bob", 72);         // set is chainable
console.log(scores.get("alice"), scores.size);  // Output: 90 2
console.log(scores.has("carol"));               // Output: false
scores.delete("bob");
console.log([...scores]);                       // Output: [ [ 'alice', 90 ] ]

// From entries / to object
const m = new Map(Object.entries({ x: 1, y: 2 }));
console.log(m.get("y"));                        // Output: 2
console.log(Object.fromEntries(m));             // Output: { x: 1, y: 2 }

// ─── 2. ANY KEY TYPE ─────────────────────────────────────────

const objKey = { id: 1 };
const fnKey = () => {};
const meta = new Map([
  [objKey, "object key"],
  [fnKey, "function key"],
  [NaN, "NaN key"],
  [1, "number 1"],
  ["1", "string '1'"],
]);
console.log(meta.get(objKey), meta.get(NaN));  // Output: object key NaN key
console.log(meta.get(1), meta.get("1"));       // Output: number 1 string '1' (no coercion)
console.log(meta.get({ id: 1 }));              // Output: undefined (different reference)

// ─── 3. ITERATING A MAP ──────────────────────────────────────

const inventory = new Map([["apples", 5], ["pears", 0], ["kiwis", 12]]);
for (const [fruit, qty] of inventory) {
  if (qty > 0) console.log(fruit, qty);
}
// Output: apples 5
//         kiwis 12
console.log([...inventory.keys()]);           // Output: [ 'apples', 'pears', 'kiwis' ]
inventory.forEach((v, k) => v === 0 && console.log(`${k} sold out`)); // Output: pears sold out

// Counting pattern (word frequency)
const counts = new Map();
for (const w of "to be or not to be".split(" ")) counts.set(w, (counts.get(w) ?? 0) + 1);
console.log(counts); // Output: Map(4) { 'to' => 2, 'be' => 2, 'or' => 1, 'not' => 1 }

// Group by (ES2024)
const grouped = Map.groupBy([1, 2, 3, 4, 5], (n) => (n % 2 ? "odd" : "even"));
console.log(grouped.get("odd")); // Output: [ 1, 3, 5 ]

// ─── 4. SET BASICS ───────────────────────────────────────────

const tags = new Set(["js", "ts", "js", "node"]);
console.log(tags, tags.size);  // Output: Set(3) { 'js', 'ts', 'node' } 3
tags.add("ts").add("react");
console.log(tags.has("react")); // Output: true

// Dedupe an array
console.log([...new Set([3, 1, 3, 2, 1])]); // Output: [ 3, 1, 2 ]

// SameValueZero
console.log(new Set([NaN, NaN, 0, -0]).size); // Output: 2

// Objects are distinct by reference
console.log(new Set([{}, {}]).size); // Output: 2

// ─── 5. SET OPERATIONS (ES2025 methods + classic versions) ───

const a = new Set([1, 2, 3, 4]);
const b = new Set([3, 4, 5]);
console.log(a.union(b));               // Output: Set(5) { 1, 2, 3, 4, 5 }
console.log(a.intersection(b));        // Output: Set(2) { 3, 4 }
console.log(a.difference(b));          // Output: Set(2) { 1, 2 }
console.log(a.symmetricDifference(b)); // Output: Set(3) { 1, 2, 5 }
console.log(new Set([3]).isSubsetOf(a)); // Output: true

// Classic (pre-2025) equivalents
const intersect = new Set([...a].filter((x) => b.has(x)));
console.log([...intersect]); // Output: [ 3, 4 ]

// Performance: Set.has is O(1) vs Array.includes O(n)
const bigArr = Array.from({ length: 100_000 }, (_, i) => i);
const bigSet = new Set(bigArr);
console.log(bigSet.has(99_999), bigArr.includes(99_999)); // Output: true true (Set is far faster)

// ─── 6. WEAKMAP — PRIVATE DATA & OBJECT-KEYED CACHES ─────────

const privateData = new WeakMap();
class Account {
  constructor(pin) {
    privateData.set(this, { pin });
  }
  check(pin) {
    return privateData.get(this).pin === pin;
  }
}
const acct = new Account(1234);
console.log(acct.check(1234), Object.keys(acct)); // Output: true []

// Memoise expensive per-object computation without leaking memory
const cache = new WeakMap();
function expensiveSummary(obj) {
  if (cache.has(obj)) return cache.get(obj) + " (cached)";
  const result = `keys=${Object.keys(obj).length}`;
  cache.set(obj, result);
  return result;
}
const doc = { a: 1, b: 2 };
console.log(expensiveSummary(doc)); // Output: keys=2
console.log(expensiveSummary(doc)); // Output: keys=2 (cached)
// When `doc` becomes unreachable, its cache entry can be GC'd automatically.

try {
  new WeakMap().set("string-key", 1);
} catch (e) {
  console.log(e.constructor.name); // Output: TypeError (keys must be objects)
}

// ─── 7. WEAKSET — MARKING OBJECTS ────────────────────────────

const visited = new WeakSet();
function visit(node) {
  if (visited.has(node)) return "already visited";
  visited.add(node);
  return "visiting";
}
const n1 = { id: 1 };
console.log(visit(n1), visit(n1)); // Output: visiting already visited

// ─── 8. MAP AS AN LRU CACHE (interview favourite) ────────────

class LRUCache {
  #map = new Map();
  constructor(capacity) {
    this.capacity = capacity;
  }
  get(key) {
    if (!this.#map.has(key)) return undefined;
    const val = this.#map.get(key);
    this.#map.delete(key);  // move to the "most recent" end
    this.#map.set(key, val);
    return val;
  }
  set(key, val) {
    this.#map.delete(key);
    this.#map.set(key, val);
    if (this.#map.size > this.capacity) {
      const oldest = this.#map.keys().next().value; // first = least recent
      this.#map.delete(oldest);
    }
  }
  keys() {
    return [...this.#map.keys()];
  }
}
const lru = new LRUCache(2);
lru.set("a", 1);
lru.set("b", 2);
lru.get("a");         // a is now most recent
lru.set("c", 3);      // evicts b
console.log(lru.keys()); // Output: [ 'a', 'c' ]
