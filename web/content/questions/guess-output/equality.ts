import { bank } from "./define.ts";

const { q, list } = bank("equality", "equality");

q(
  1,
  `console.log(1 == "1", 1 === "1");`,
  "true false",
  ["false false", "true true", "false true"],
  "`==` converts the string to a number before comparing; `===` compares types first, so a number never equals a string.",
);

q(
  1,
  `console.log(null == undefined, null === undefined);`,
  "true false",
  ["false false", "true true", "false true"],
  "`null` and `undefined` are loosely equal to each other (and to nothing else), but they are different types, so `===` is false.",
);

q(
  1,
  `console.log(NaN === NaN, Object.is(NaN, NaN));`,
  "false true",
  ["true true", "false false", "true false"],
  "`NaN` is the only value not equal to itself under `===`. `Object.is` treats `NaN` as the same as `NaN`.",
);

q(
  1,
  `console.log(0 === -0, Object.is(0, -0));`,
  "true false",
  ["false false", "true true", "false true"],
  "`===` ignores the sign of zero. `Object.is` can tell `0` and `-0` apart.",
);

q(
  1,
  `console.log([1, 2] == [1, 2], [1, 2] === [1, 2]);`,
  "false false",
  ["true true", "true false", "false true"],
  "Objects (including arrays) are compared by reference. Two separately created arrays are never equal, however similar they look.",
);

q(
  1,
  `const a = { x: 1 };
const b = a;
b.x = 2;
console.log(a === b, a.x);`,
  "true 2",
  ["false 1", "true 1", "false 2"],
  "`b` points at the same object as `a`, so they are identical and a change through one shows through the other.",
);

q(
  2,
  `console.log("" == 0, "0" == false, "" == "0");`,
  "true true false",
  ["true false false", "false false false", "true true true"],
  '`"" == 0` and `"0" == false` both convert to numbers (`0 == 0`). Two strings are compared as strings, and `""` is not `"0"`.',
);

q(
  2,
  `console.log(null == 0, null >= 0, null > 0);`,
  "false true false",
  ["true true false", "false false false", "true true true"],
  "`==` never converts `null` to a number, so `null == 0` is false. The relational operators do convert it to `0`, so `>=` is true and `>` is false.",
);

q(
  2,
  `console.log(undefined == 0, undefined == false, undefined == null);`,
  "false false true",
  ["true true true", "false true true", "true false false"],
  "`undefined` is loosely equal only to `null` (and itself). It is not equal to `0` or `false`.",
);

q(
  2,
  `console.log([] == false, [0] == false, [1] == true);`,
  "true true true",
  ["false false true", "true false true", "true true false"],
  'The array becomes a string (`""`, `"0"`, `"1"`), then a number, and is compared with the boolean converted to a number.',
);

q(
  2,
  `console.log("b" > "a", "B" > "a", "10" > "9", 10 > "9");`,
  "true false false true",
  ["true true true true", "true false true true", "false false false true"],
  'Two strings compare character by character: `"1"` sorts before `"9"`, and uppercase letters sort before lowercase. If one side is a number, both become numbers.',
);

q(
  2,
  `const key = {};
const m = new Map([[key, 1]]);
console.log(m.get(key), m.get({}));`,
  "1 undefined",
  ["1 1", "undefined undefined", "undefined 1"],
  "A `Map` compares keys with SameValueZero, which is by reference for objects. `{}` is a fresh, different object.",
);

q(
  3,
  `console.log([NaN].includes(NaN), [NaN].indexOf(NaN));`,
  "true -1",
  ["false -1", "true 0", "false 0"],
  "`includes` uses SameValueZero, which treats `NaN` as equal to itself. `indexOf` uses `===`, which never matches `NaN`.",
);

q(
  3,
  `console.log({} == "[object Object]", [] == ![]);`,
  "true true",
  ["false false", "true false", "false true"],
  'The first converts the object to its string form. In the second, `![]` is `false`, then both sides become `0` (`[]` → `""` → `0`).',
);

q(
  3,
  `console.log(typeof null === "object", null instanceof Object, Object.is(+0, -0 + 0));`,
  "true false true",
  ["true true true", "false false true", "true false false"],
  '`typeof null` is the quirky `"object"`, but `null` is not an instance of anything. `-0 + 0` is `+0`, so `Object.is` reports the values as the same.',
);

/* ── Phase 6 ── */

q(
  1,
  'console.log(1 === 1.0, "a" === new String("a"));',
  "true false",
  ["true true", "false false", "false true"],
  "There is one number type; a String object is not a primitive.",
);
q(
  2,
  "const a = [1];\nconsole.log(a == a, [1] == [1], [1] == 1);",
  "true false true",
  ["true true true", "false false true", "true false false"],
  "Objects compare by identity unless the other side is a primitive.",
);
q(
  2,
  "console.log(NaN == NaN, Object.is(NaN, NaN), [NaN].includes(NaN));",
  "false true true",
  ["false false false", "true true true", "false true false"],
  "`includes` and `Object.is` treat NaN as equal to itself.",
);
q(
  2,
  "console.log(null >= 0, null > 0, null == 0);",
  "true false false",
  ["false false false", "true false true", "false false true"],
  "Relational operators convert null to 0; `==` does not.",
);
q(
  3,
  'console.log("\\t\\n" == 0, "0" == false, null == false);',
  "true true false",
  ["false true false", "true true true", "false true true"],
  "Whitespace converts to 0, while null only equals undefined.",
);

export default list;
