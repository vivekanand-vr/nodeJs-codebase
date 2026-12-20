/*
 * ============================================================
 *  CH 05 - Arrays: The Basics
 * ============================================================
 *
 *  THEORY:
 *  -------
 *  Arrays are ordered, zero-indexed, resizable lists. Under the hood
 *  they are OBJECTS whose keys are "0", "1", ... plus a special
 *  `length` property. typeof [] === "object" → use Array.isArray().
 *
 *  MUTATING vs NON-MUTATING (very important for React/Redux!):
 *  ┌────────────────────────────────┬─────────────────────────────────┐
 *  │ MUTATE the original            │ Return a NEW array              │
 *  ├────────────────────────────────┼─────────────────────────────────┤
 *  │ push, pop, shift, unshift      │ concat, slice, map, filter      │
 *  │ splice, sort, reverse, fill    │ toSorted, toReversed,           │
 *  │ copyWithin                     │ toSpliced, with (ES2023)        │
 *  └────────────────────────────────┴─────────────────────────────────┘
 *
 *  RETURN VALUES (common interview trap):
 *   push/unshift → new length      pop/shift → removed element
 *   splice       → array of removed elements
 *
 *  KEY POINTS:
 *  -----------
 *  - `const arr = []` prevents REASSIGNMENT, not mutation.
 *  - Setting length truncates; assigning far indices creates "holes".
 *  - sort() converts to strings by default → [10, 9, 1].sort() = [1, 10, 9]
 * ============================================================
 */

// ─── 1. CREATING ARRAYS ──────────────────────────────────────

const fruits = ["apple", "banana"];
const empty = [];
const filled = new Array(3).fill(0);
const fromLength = Array.from({ length: 4 }, (_, i) => i * i);
const ofArr = Array.of(7);         // vs new Array(7) → 7 empty slots!

console.log(fruits.length, empty.length); // Output: 2 0
console.log(filled);                      // Output: [ 0, 0, 0 ]
console.log(fromLength);                  // Output: [ 0, 1, 4, 9 ]
console.log(ofArr, new Array(7).length);  // Output: [ 7 ] 7
console.log(typeof fruits, Array.isArray(fruits)); // Output: object true

// ─── 2. READING & WRITING ────────────────────────────────────

console.log(fruits[0], fruits.at(-1)); // Output: apple banana
fruits[1] = "blueberry";
console.log(fruits);                   // Output: [ 'apple', 'blueberry' ]

// ─── 3. ADD / REMOVE AT THE ENDS ─────────────────────────────

const stack = [1, 2];
console.log(stack.push(3, 4)); // Output: 4  (new length)
console.log(stack.pop());      // Output: 4  (removed element)
console.log(stack.unshift(0)); // Output: 4  (new length)
console.log(stack.shift());    // Output: 0
console.log(stack);            // Output: [ 1, 2, 3 ]

// push/pop = stack (LIFO), push/shift = queue (FIFO; shift is O(n))

// ─── 4. splice — THE SWISS ARMY KNIFE (mutates) ──────────────

const letters = ["a", "b", "c", "d", "e"];
const removed = letters.splice(1, 2);          // remove 2 from index 1
console.log(removed, letters);                 // Output: [ 'b', 'c' ] [ 'a', 'd', 'e' ]
letters.splice(1, 0, "X", "Y");                // insert without removing
console.log(letters);                          // Output: [ 'a', 'X', 'Y', 'd', 'e' ]
letters.splice(-1, 1, "Z");                    // replace the last element
console.log(letters);                          // Output: [ 'a', 'X', 'Y', 'd', 'Z' ]

// ─── 5. slice — COPY A PORTION (does not mutate) ─────────────

const nums = [10, 20, 30, 40, 50];
console.log(nums.slice(1, 3)); // Output: [ 20, 30 ]
console.log(nums.slice(-2));   // Output: [ 40, 50 ]
const copy = nums.slice();     // shallow copy (same as [...nums])
console.log(copy === nums);    // Output: false

// ─── 6. SEARCHING ────────────────────────────────────────────

console.log(nums.indexOf(30), nums.indexOf(99)); // Output: 2 -1
console.log(nums.includes(40));                  // Output: true
console.log([NaN].indexOf(NaN), [NaN].includes(NaN)); // Output: -1 true

// ─── 7. COMBINING ────────────────────────────────────────────

const a = [1, 2];
const b = [3, 4];
console.log(a.concat(b));    // Output: [ 1, 2, 3, 4 ]
console.log([...a, ...b, 5]); // Output: [ 1, 2, 3, 4, 5 ]

// ─── 8. SORTING & REVERSING ──────────────────────────────────

console.log([10, 9, 1, 100].sort());               // Output: [ 1, 10, 100, 9 ] (string order!)
console.log([10, 9, 1, 100].sort((x, y) => x - y)); // Output: [ 1, 9, 10, 100 ]

const original = [3, 1, 2];
const sorted = original.toSorted();  // ES2023 — non-mutating
console.log(original, sorted);       // Output: [ 3, 1, 2 ] [ 1, 2, 3 ]
const reversedInPlace = original.reverse();
console.log(original === reversedInPlace); // Output: true (same array, mutated)

// ─── 9. length TRICKS & HOLES ────────────────────────────────

const list = [1, 2, 3, 4, 5];
list.length = 2;
console.log(list);          // Output: [ 1, 2 ]
list[5] = 6;
console.log(list);          // Output: [ 1, 2, <3 empty items>, 6 ]
console.log(list.length);   // Output: 6

// Clearing an array: arr.length = 0 (mutates — all references see it)

// ─── 10. CONST ARRAYS CAN STILL MUTATE ───────────────────────

const frozenRef = [1];
frozenRef.push(2);           // allowed
console.log(frozenRef);      // Output: [ 1, 2 ]
// frozenRef = [];           // TypeError: Assignment to constant variable

// ─── 11. ARRAY-LIKE vs ARRAY ─────────────────────────────────

const arrayLike = { 0: "x", 1: "y", length: 2 };
console.log(Array.isArray(arrayLike));  // Output: false
console.log(Array.from(arrayLike));     // Output: [ 'x', 'y' ]

// ─── 12. DESTRUCTURING (preview — see CH 07) ─────────────────

const [first, , third = "default", ...rest] = ["one", "two", undefined, "four", "five"];
console.log(first, third, rest); // Output: one default [ 'four', 'five' ]
