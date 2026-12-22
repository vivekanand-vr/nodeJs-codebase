import { bank } from "./define.ts";

const { q, list } = bank("coercion", "coercion");

q(
  1,
  `console.log("5" + 3);`,
  "53",
  ["8", "NaN", "TypeError"],
  '`+` with a string on either side concatenates, so the number `3` becomes `"3"` and the result is the string `"53"`.',
);

q(
  1,
  `console.log("5" - 3);`,
  "2",
  ["53", "NaN", '"2"'],
  "`-` has no string meaning, so both operands are converted to numbers: `5 - 3` is `2`.",
);

q(
  1,
  `console.log(true + 1);`,
  "2",
  ["true1", "1", "NaN"],
  "With no strings involved, `+` converts to numbers. `true` becomes `1`, so the sum is `2`.",
);

q(
  1,
  `console.log(Number(""), Number(" "), Number("12px"));`,
  "0 0 NaN",
  ["NaN NaN NaN", "0 0 12", "0 NaN NaN"],
  'An empty or whitespace-only string converts to `0`. Any other text that is not a complete number, like `"12px"`, gives `NaN`.',
);

q(
  1,
  `console.log(typeof NaN, typeof null, typeof undefined);`,
  "number object undefined",
  ["NaN null undefined", "number null undefined", "number object object"],
  '`NaN` is a special number value, so its type is `"number"`. `typeof null` is `"object"`, a historic quirk of the language.',
);

q(
  1,
  `console.log("[" + ([] + []) + "]", [] + {});`,
  "[] [object Object]",
  ["[0] [object Object]", "[undefined] NaN", "[] 0"],
  'Arrays convert to strings by joining their items, so `[]` becomes `""`. `{}` becomes `"[object Object]"`.',
);

q(
  2,
  `console.log(1 + 2 + "3");`,
  "33",
  ["123", "6", "NaN"],
  'The operators run left to right. `1 + 2` is `3` (a number), and then `3 + "3"` concatenates to `"33"`.',
);

q(
  2,
  `console.log("3" + 1 + 2);`,
  "312",
  ["6", "33", "15"],
  '`"3" + 1` is already a string, `"31"`, so adding `2` concatenates again to `"312"`.',
);

q(
  2,
  `console.log(+"", +"0x10", +"1e3", +[]);`,
  "0 16 1000 0",
  ["NaN 16 1000 NaN", "0 NaN 1000 0", "0 16 1000 NaN"],
  'Unary `+` is `Number()`. An empty string is `0`, hex and exponent notation are understood, and `[]` becomes `""` and then `0`.',
);

q(
  2,
  `console.log(parseInt("08"), parseInt("0x1f"), parseInt("12.9px"), parseInt(""));`,
  "8 31 12 NaN",
  ["0 31 12 0", "8 NaN 12 NaN", "8 31 12.9 0"],
  '`parseInt` reads as many leading digits as it can: `"08"` is `8` (not octal), `0x` means hex, `.` stops the read, and an empty string has nothing to read, giving `NaN`.',
);

q(
  2,
  `console.log(!!"0", !!"", !!0, !![], !!{});`,
  "true false false true true",
  ["false false false true true", "true false false false true", "true false false false false"],
  'Only these are falsy: `false`, `0`, `-0`, `0n`, `""`, `null`, `undefined`, `NaN`. The string `"0"` has a character, so it is truthy, and so are `[]` and `{}`.',
);

q(
  2,
  `console.log(String([1, [2, 3]]), String({}), String(null));`,
  "1,2,3 [object Object] null",
  ["1,[2,3] {} null", "1,2,3 {} undefined", "[1,2,3] [object Object] null"],
  'Arrays join their items with commas and flatten nested arrays as they go. Plain objects print `[object Object]`, and `String(null)` is `"null"`.',
);

q(
  3,
  `const obj = { valueOf: () => 42, toString: () => "str" };
console.log(obj + 1, \`\${obj}\`, obj * 2);`,
  "43 str 84",
  ["str1 str NaN", "43 42 84", "43 str NaN"],
  "Arithmetic asks for a number hint, so `valueOf` is used: `42 + 1` and `42 * 2`. A template literal asks for a string hint, so `toString` wins there.",
);

q(
  3,
  `const d = new Date(0);
console.log(typeof (d + 1), typeof (d - 1));`,
  "string number",
  ["number number", "string string", "number string"],
  "A `Date` is the one built-in whose default hint for `+` is string, so `d + 1` is string concatenation. `-` always converts to numbers.",
);

q(
  3,
  `const o = { [Symbol.toPrimitive](hint) { return hint === "number" ? 7 : hint; } };
console.log(+o, \`\${o}\`, o + "");`,
  "7 string default",
  ["7 string string", "7 default default", "NaN string default"],
  '`Symbol.toPrimitive` receives the hint. Unary `+` passes `"number"`, a template literal passes `"string"`, and `+ ""` passes `"default"`.',
);

/* ── Phase 6 ── */

q(
  1,
  'console.log("10" < "9", 10 < 9);',
  "true false",
  ["false false", "true true", "false true"],
  "Two strings compare character by character, numbers numerically.",
);
q(
  1,
  'console.log(+"" + +"3", "" + 3 + 4);',
  "3 34",
  ["NaN 34", "3 7", "03 34"],
  "An empty string converts to 0; concatenation runs left to right.",
);
q(
  2,
  "console.log([2] * [3], [2] + [3]);",
  "6 23",
  ["6 5", "NaN 23", "NaN [2,3]"],
  "Arithmetic converts arrays to numbers, `+` joins their strings.",
);
q(
  2,
  'console.log(null + 1, undefined + 1, "" + null);',
  "1 NaN null",
  ["NaN NaN null", "1 1 ", "1 NaN "],
  "`null` is 0 in maths, `undefined` is NaN.",
);
q(
  3,
  "console.log([] == false, [0] == false, [] == ![]);",
  "true true true",
  ["false false true", "true false false", "false true false"],
  "All sides convert to the number 0.",
);

export default list;
