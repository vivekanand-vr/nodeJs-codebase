import { bank } from "./define.ts";

const { q, list } = bank("arrays", "arrays");

q(
  1,
  `const a = [1, 2, 3];
a.length = 1;
console.log(a);`,
  "[ 1 ]",
  ["[ 1, 2, 3 ]", "[ 3 ]", "1"],
  "Setting `length` smaller truncates the array in place.",
);

q(
  1,
  `console.log([1, 2, 3].map((x) => x * 2));`,
  "[ 2, 4, 6 ]",
  ["[ 1, 2, 3 ]", "6", "undefined"],
  "`map` returns a new array with each item transformed.",
);

q(
  1,
  `const a = [1, 2, 3];
const b = a.push(4);
console.log(b, a.length);`,
  "4 4",
  ["4 3", "[ 1, 2, 3, 4 ] 4", "undefined 4"],
  "`push` mutates the array and returns the new length, not the array.",
);

q(
  1,
  `console.log([1, 2, 3].slice(1), [1, 2, 3].splice(1));`,
  "[ 2, 3 ] [ 2, 3 ]",
  ["[ 1, 2, 3 ] [ 2, 3 ]", "[ 2, 3 ] [ 1 ]", "[ 1 ] [ 2, 3 ]"],
  "Both return `[2, 3]` here. The difference is that `splice` also removes those items from the original array, while `slice` leaves it untouched.",
);

q(
  1,
  `console.log([10, 9, 1].sort());`,
  "[ 1, 10, 9 ]",
  ["[ 1, 9, 10 ]", "[ 10, 9, 1 ]", "[ 9, 10, 1 ]"],
  'Without a comparator, `sort` converts items to strings and compares them as text, so `"10"` comes before `"9"`.',
);

q(
  2,
  `console.log(["1", "2", "3"].map(parseInt));`,
  "[ 1, NaN, NaN ]",
  ["[ 1, 2, 3 ]", "[ 1, 2, NaN ]", "[ NaN, NaN, NaN ]"],
  '`map` passes `(item, index)`, so `parseInt` receives the index as its radix: `parseInt("2", 1)` and `parseInt("3", 2)` are `NaN`.',
);

q(
  2,
  `const a = [1, 2, 3, 4];
console.log(a.reduce((sum, x) => sum + x), [].reduce((s, x) => s + x, "empty"));`,
  "10 empty",
  ["10 undefined", "10 TypeError", "0 empty"],
  "Without an initial value, `reduce` starts with the first item. Providing one works even on an empty array.",
);

q(
  2,
  `const arr = [1, , 3];
console.log(arr.length, arr.map((x) => x * 2));`,
  "3 [ 2, <1 empty item>, 6 ]",
  ["3 [ 2, NaN, 6 ]", "2 [ 2, 6 ]", "3 [ 2, undefined, 6 ]"],
  "A hole is not the same as `undefined`. `map` skips holes and keeps them in the result.",
);

q(
  2,
  `const a = [1, 2, 3];
a.forEach((x) => { if (x === 1) a.push(99); });
console.log(a.length);`,
  "4",
  ["3", "5", "Infinity"],
  "`forEach` only visits indexes up to the length at the start, but the push still grows the array.",
);

q(
  2,
  `console.log([3, 1, 2].toSorted(), [1, 2, 3].at(-1), [1, 2, 3].findLast((x) => x < 3));`,
  "[ 1, 2, 3 ] 3 2",
  ["[ 3, 1, 2 ] 3 2", "[ 1, 2, 3 ] 1 2", "[ 1, 2, 3 ] 3 3"],
  "`toSorted` returns a sorted copy and leaves the original alone. `at(-1)` is the last item, and `findLast` searches from the end.",
);

q(
  2,
  `console.log([1, [2, [3, [4]]]].flat(), [1, [2, [3, [4]]]].flat(Infinity));`,
  "[ 1, 2, [ 3, [ 4 ] ] ] [ 1, 2, 3, 4 ]",
  [
    "[ 1, 2, 3, 4 ] [ 1, 2, 3, 4 ]",
    "[ 1, [ 2, [ 3, [ 4 ] ] ] ] [ 1, 2, 3, 4 ]",
    "[ 1, 2, [ 3, [ 4 ] ] ] [ 1, 2, [ 3, [ 4 ] ] ]",
  ],
  "`flat()` flattens one level by default. Pass a depth, or `Infinity`, to go deeper.",
);

q(
  2,
  `const a = Array(3).fill([]);
a[0].push("x");
console.log(a.map((x) => x.length).join());`,
  "1,1,1",
  ["1,0,0", "0,0,0", "3,3,3"],
  "`fill` puts the very same array into every slot. They are one object, so a change shows in all of them.",
);

q(
  3,
  `console.log(["b", "a", "C"].sort(), [5, 25, 100].sort((a, b) => b - a));`,
  "[ 'C', 'a', 'b' ] [ 100, 25, 5 ]",
  ["[ 'a', 'b', 'C' ] [ 100, 25, 5 ]", "[ 'C', 'a', 'b' ] [ 5, 25, 100 ]", "[ 'a', 'b', 'C' ] [ 5, 25, 100 ]"],
  "Default sort is by UTF-16 code units, so uppercase letters come first. `b - a` sorts numbers in descending order.",
);

q(
  3,
  `const a = [1, 2, 3];
const b = a.filter(Boolean).map(String);
console.log(b, a.indexOf("2"), a.includes(2));`,
  "[ '1', '2', '3' ] -1 true",
  ["[ 1, 2, 3 ] -1 true", "[ '1', '2', '3' ] 1 true", "[ '1', '2', '3' ] -1 false"],
  '`indexOf` uses strict equality, so `"2"` does not match the number `2`. `includes(2)` does match.',
);

q(
  3,
  `const a = [1, 2, 3, 4, 5];
const removed = a.splice(1, 2, "x");
console.log(a, removed);`,
  "[ 1, 'x', 4, 5 ] [ 2, 3 ]",
  ["[ 1, 'x', 3, 4, 5 ] [ 2 ]", "[ 1, 'x', 4, 5 ] [ 2 ]", "[ 'x', 4, 5 ] [ 1, 2, 3 ]"],
  '`splice(start, deleteCount, ...items)` removes two items from index 1 and inserts `"x"` there, returning what was removed.',
);

q(
  3,
  `const nested = [[1, 2], [3]];
const copy = [...nested];
copy[0].push(99);
copy.push([4]);
console.log(nested.length, nested[0].length);`,
  "2 3",
  ["3 3", "2 2", "3 2"],
  "Spread makes a shallow copy. The outer arrays are separate, but the inner `[1, 2]` array is shared between both.",
);

/* ── Phase 6 ── */

q(
  1,
  'console.log([1, 2, 3].map((n) => n * 2).join("-"));',
  "2-4-6",
  ["1-2-3", "2,4,6", "246"],
  "`join` uses the given separator.",
);
q(
  2,
  "const a = [1, 2, 3, 4];\nfor (const x of a) if (x % 2 === 0) a.splice(a.indexOf(x), 1);\nconsole.log(a.join());",
  "1,3",
  ["1,3,4", "1,2,3,4", "1,4"],
  "Removing while iterating skips the element that shifts into place.",
);
q(
  2,
  "const a = new Array(3).fill([]);\na[0].push(1);\nconsole.log(a[1].length);",
  "1",
  ["0", "3", "undefined"],
  "`fill` puts the same array in every slot.",
);
q(
  2,
  "console.log([3, 1, 2].sort((a, b) => b - a)[0], Array.from({ length: 3 }, (_, i) => i).join());",
  "3 0,1,2",
  ["1 0,1,2", "3 1,2,3", "2 0,1,2"],
  "A descending sort puts 3 first; indexes start at 0.",
);
q(
  3,
  "const a = [1, 2, 3];\na.length = 1;\na.length = 3;\nconsole.log(a[1], a.length);",
  "undefined 3",
  ["2 3", "undefined 1", "null 3"],
  "Shrinking `length` deletes the elements for good.",
);

export default list;
