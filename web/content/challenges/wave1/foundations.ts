import type { Challenge } from "../../../src/lib/content/challenge-types.ts";
import { c, js } from "../define.ts";

export const foundations: Record<string, Challenge[]> = {
  "getting-started/what-is-javascript": [
    c(
      "easy",
      "environment",
      "Where am I running?",
      'Write `environment(globalObject)` that returns `"browser"` when the object has a `window` property, `"node"` when it has `process`, and `"unknown"` otherwise.',
      js`function environment(globalObject) {
  // your code
}`,
      [
        ["detects a browser", 'assert.equal(environment({ window: {} }), "browser")'],
        ["detects Node", 'assert.equal(environment({ process: {} }), "node")'],
        ["falls back", 'assert.equal(environment({}), "unknown")'],
      ],
      ["The `in` operator checks whether a property exists."],
      js`function environment(globalObject) {
  if ("window" in globalObject) return "browser";
  if ("process" in globalObject) return "node";
  return "unknown";
}`,
    ),
    c(
      "easy",
      "host-or-language",
      "Language or host?",
      'Write `isLanguageFeature(name)` that returns `true` for names that are part of JavaScript itself (they exist on `globalThis` as ECMAScript built-ins): `"Array"`, `"Promise"`, `"JSON"`, `"Map"`, `"Math"`. Everything else, such as `"document"` or `"setTimeout"`, is from the host.',
      js`function isLanguageFeature(name) {
  // your code
}`,
      [
        [
          "built-ins are true",
          'for (const n of ["Array", "Promise", "JSON", "Map", "Math"]) assert.equal(isLanguageFeature(n), true)',
        ],
        [
          "host APIs are false",
          'for (const n of ["document", "setTimeout", "fetch"]) assert.equal(isLanguageFeature(n), false)',
        ],
      ],
      ["Keep the known names in a `Set`."],
      js`function isLanguageFeature(name) {
  return new Set(["Array", "Promise", "JSON", "Map", "Math"]).has(name);
}`,
    ),
    c(
      "medium",
      "run-to-completion",
      "Predict the order",
      'Write `order()` that returns a **promise** for an array recording when each step ran. Push `"sync"` directly, `"microtask"` from a resolved promise and `"task"` from a 0 ms timer, and resolve after the timer.',
      js`function order() {
  const log = [];
  // your code
}`,
      [
        ["records the three steps in order", 'assert.deepEqual(await order(), ["sync", "microtask", "task"])'],
        ["returns a promise", "assert.ok(order() instanceof Promise)"],
      ],
      ["Wrap everything in `new Promise`.", "Resolve inside the timer callback."],
      js`function order() {
  const log = [];
  return new Promise((resolve) => {
    setTimeout(() => {
      log.push("task");
      resolve(log);
    }, 0);
    Promise.resolve().then(() => log.push("microtask"));
    log.push("sync");
  });
}`,
    ),
  ],
  "getting-started/strict-mode-and-asi": [
    c(
      "easy",
      "fix-return",
      "Rescue the return",
      "ASI makes `makeUser` return `undefined`. Fix it so it returns the object.",
      js`function makeUser(name) {
  return
  {
    name: name
  };
}`,
      [["returns the object", 'assert.deepEqual(makeUser("Ann"), { name: "Ann" })']],
      ["The `{` must start on the same line as `return`."],
      js`function makeUser(name) {
  return {
    name: name,
  };
}`,
    ),
    c(
      "easy",
      "fix-leak",
      "Stop the accidental global",
      "`total` leaks a global `sum`, which strict mode rejects. Fix `total` so it works in strict mode.",
      js`"use strict";
function total(prices) {
  sum = 0;
  for (const p of prices) sum += p;
  return sum;
}`,
      [
        ["adds the prices", "assert.equal(total([1, 2, 3]), 6)"],
        ["creates no global", 'total([1]); assert.equal("sum" in globalThis, false)'],
      ],
      ["Declare the variable with `let`."],
      js`"use strict";
function total(prices) {
  let sum = 0;
  for (const p of prices) sum += p;
  return sum;
}`,
    ),
    c(
      "medium",
      "safe-set",
      "Report a read-only write",
      "In strict mode writing to a frozen object throws. Write `safeSet(obj, key, value)` that returns `true` when the write works and `false` when it throws a `TypeError`.",
      js`function safeSet(obj, key, value) {
  "use strict";
  // your code
}`,
      [
        ["writes a normal object", 'const o = {}; assert.equal(safeSet(o, "a", 1), true); assert.equal(o.a, 1)'],
        ["reports a frozen object", 'assert.equal(safeSet(Object.freeze({ a: 1 }), "a", 2), false)'],
      ],
      ["Use `try/catch` around the assignment."],
      js`function safeSet(obj, key, value) {
  "use strict";
  try {
    obj[key] = value;
    return true;
  } catch (e) {
    if (e instanceof TypeError) return false;
    throw e;
  }
}`,
    ),
  ],
  "values-and-types/numbers-and-math": [
    c(
      "easy",
      "clamp",
      "Clamp",
      "Write `clamp(n, min, max)` that keeps `n` inside the range.",
      js`function clamp(n, min, max) {
  // your code
}`,
      [
        ["inside", "assert.equal(clamp(5, 0, 10), 5)"],
        ["below", "assert.equal(clamp(-3, 0, 10), 0)"],
        ["above", "assert.equal(clamp(99, 0, 10), 10)"],
      ],
      ["Combine `Math.min` and `Math.max`."],
      js`function clamp(n, min, max) {
  return Math.min(Math.max(n, min), max);
}`,
    ),
    c(
      "medium",
      "close-enough",
      "Compare floats",
      "Write `nearlyEqual(a, b)` so that `nearlyEqual(0.1 + 0.2, 0.3)` is `true` while different numbers are `false`.",
      js`function nearlyEqual(a, b) {
  // your code
}`,
      [
        ["handles float error", "assert.equal(nearlyEqual(0.1 + 0.2, 0.3), true)"],
        ["rejects different numbers", "assert.equal(nearlyEqual(1, 1.001), false)"],
      ],
      ["Compare the difference with `Number.EPSILON`."],
      js`function nearlyEqual(a, b) {
  return Math.abs(a - b) < Number.EPSILON * Math.max(1, Math.abs(a), Math.abs(b));
}`,
    ),
    c(
      "hard",
      "big-factorial",
      "Factorial without rounding",
      "Write `factorial(n)` that returns an exact **BigInt**.",
      js`function factorial(n) {
  // your code
}`,
      [
        ["small values", "assert.equal(factorial(5), 120n)"],
        ["zero", "assert.equal(factorial(0), 1n)"],
        ["stays exact", "assert.equal(factorial(20) * 21n, factorial(21))"],
      ],
      ["Start with `1n` and multiply by `BigInt(i)`."],
      js`function factorial(n) {
  let out = 1n;
  for (let i = 2; i <= n; i++) out *= BigInt(i);
  return out;
}`,
    ),
  ],
  "values-and-types/strings": [
    c(
      "easy",
      "capitalize",
      "Capitalize words",
      "Write `titleCase(text)` that capitalizes the first letter of every word and lowercases the rest.",
      js`function titleCase(text) {
  // your code
}`,
      [
        ["capitalizes", 'assert.equal(titleCase("hello WORLD"), "Hello World")'],
        ["keeps an empty string", 'assert.equal(titleCase(""), "")'],
      ],
      ['`split(" ")`, map, then `join(" ")`.', "`word.charAt(0)` is safe for empty words."],
      js`function titleCase(text) {
  return text
    .split(" ")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
    .join(" ");
}`,
    ),
    c(
      "medium",
      "palindrome",
      "Palindrome",
      "Write `isPalindrome(text)` ignoring case, spaces and punctuation.",
      js`function isPalindrome(text) {
  // your code
}`,
      [
        ["phrase", 'assert.equal(isPalindrome("A man, a plan, a canal: Panama"), true)'],
        ["not one", 'assert.equal(isPalindrome("hello"), false)'],
      ],
      ["Remove everything that is not a letter or digit first."],
      js`function isPalindrome(text) {
  const clean = text.toLowerCase().replace(/[^a-z0-9]/g, "");
  return clean === [...clean].reverse().join("");
}`,
    ),
    c(
      "hard",
      "count-graphemes",
      "Count what people see",
      '`"👍🏽".length` is 4. Write `visibleLength(text)` that counts user-perceived characters.',
      js`function visibleLength(text) {
  return text.length;
}`,
      [
        ["plain text", 'assert.equal(visibleLength("abc"), 3)'],
        ["emoji with skin tone", 'assert.equal(visibleLength("👍🏽"), 1)'],
        ["family emoji", 'assert.equal(visibleLength("👨‍👩‍👧"), 1)'],
      ],
      ["`Intl.Segmenter` splits text into graphemes."],
      js`function visibleLength(text) {
  return [...new Intl.Segmenter().segment(text)].length;
}`,
    ),
  ],
  "data-structures-1/arrays-basics": [
    c(
      "easy",
      "unique",
      "Remove duplicates",
      "Write `unique(list)` that returns a new array with duplicates removed, keeping the first occurrence.",
      js`function unique(list) {
  // your code
}`,
      [
        ["removes repeats", "assert.deepEqual(unique([1, 2, 1, 3, 2]), [1, 2, 3])"],
        ["leaves the input alone", "const a = [1, 1]; unique(a); assert.equal(a.length, 2)"],
      ],
      ["A `Set` keeps insertion order."],
      js`function unique(list) {
  return [...new Set(list)];
}`,
    ),
    c(
      "medium",
      "chunk",
      "Chunk",
      "Write `chunk(list, size)` that splits an array into pieces of `size` (the last may be shorter).",
      js`function chunk(list, size) {
  // your code
}`,
      [
        ["splits evenly", "assert.deepEqual(chunk([1, 2, 3, 4], 2), [[1, 2], [3, 4]])"],
        ["keeps the remainder", "assert.deepEqual(chunk([1, 2, 3], 2), [[1, 2], [3]])"],
        ["empty input", "assert.deepEqual(chunk([], 3), [])"],
      ],
      ["Step `i` by `size` and `slice(i, i + size)`."],
      js`function chunk(list, size) {
  const out = [];
  for (let i = 0; i < list.length; i += size) out.push(list.slice(i, i + size));
  return out;
}`,
    ),
    c(
      "hard",
      "rotate",
      "Rotate",
      "Write `rotate(list, k)` that returns a copy rotated right by `k` places. `k` may be negative or larger than the length.",
      js`function rotate(list, k) {
  // your code
}`,
      [
        ["right", "assert.deepEqual(rotate([1, 2, 3, 4], 1), [4, 1, 2, 3])"],
        ["left with negative k", "assert.deepEqual(rotate([1, 2, 3, 4], -1), [2, 3, 4, 1])"],
        ["large k", "assert.deepEqual(rotate([1, 2, 3], 7), [3, 1, 2])"],
        ["empty", "assert.deepEqual(rotate([], 2), [])"],
      ],
      ["Normalise k with `((k % n) + n) % n`."],
      js`function rotate(list, k) {
  const n = list.length;
  if (!n) return [];
  const cut = n - (((k % n) + n) % n);
  return [...list.slice(cut), ...list.slice(0, cut)];
}`,
    ),
  ],
  "data-structures-1/objects-basics": [
    c(
      "easy",
      "pick",
      "Pick keys",
      "Write `pick(obj, keys)` returning a new object with only those keys that exist.",
      js`function pick(obj, keys) {
  // your code
}`,
      [
        ["picks", 'assert.deepEqual(pick({ a: 1, b: 2, c: 3 }, ["a", "c"]), { a: 1, c: 3 })'],
        ["skips missing keys", 'assert.deepEqual(pick({ a: 1 }, ["a", "z"]), { a: 1 })'],
      ],
      ["`Object.hasOwn(obj, key)` tells you whether it exists."],
      js`function pick(obj, keys) {
  return Object.fromEntries(keys.filter((k) => Object.hasOwn(obj, k)).map((k) => [k, obj[k]]));
}`,
    ),
    c(
      "medium",
      "invert",
      "Invert",
      "Write `invert(obj)` that swaps keys and values.",
      js`function invert(obj) {
  // your code
}`,
      [
        ["swaps", 'assert.deepEqual(invert({ a: "x", b: "y" }), { x: "a", y: "b" })'],
        ["empty", "assert.deepEqual(invert({}), {})"],
      ],
      ["`Object.entries` and `Object.fromEntries`."],
      js`function invert(obj) {
  return Object.fromEntries(Object.entries(obj).map(([k, v]) => [v, k]));
}`,
    ),
    c(
      "hard",
      "get-path",
      "Deep get",
      'Write `get(obj, path, fallback)` for paths like `"a.b.0.c"`. Return `fallback` when any step is missing.',
      js`function get(obj, path, fallback) {
  // your code
}`,
      [
        ["reads nested", 'assert.equal(get({ a: { b: [{ c: 5 }] } }, "a.b.0.c"), 5)'],
        ["uses the fallback", 'assert.equal(get({ a: null }, "a.b", "none"), "none")'],
        ["keeps falsy values", 'assert.equal(get({ a: 0 }, "a", 9), 0)'],
      ],
      ["Walk the parts, stopping at `null` or `undefined`."],
      js`function get(obj, path, fallback) {
  let value = obj;
  for (const key of path.split(".")) {
    if (value === null || value === undefined) return fallback;
    value = value[key];
  }
  return value === undefined ? fallback : value;
}`,
    ),
  ],
  "errors-json-dates-regex/error-handling": [
    c(
      "easy",
      "try-parse",
      "Never throw",
      "Write `attempt(fn)` that returns `{ ok: true, value }` or `{ ok: false, error }`.",
      js`function attempt(fn) {
  // your code
}`,
      [
        ["success", "assert.deepEqual(attempt(() => 2), { ok: true, value: 2 })"],
        [
          "failure",
          'const r = attempt(() => { throw new Error("no"); }); assert.equal(r.ok, false); assert.equal(r.error.message, "no")',
        ],
      ],
      ["`try` returns one shape, `catch` the other."],
      js`function attempt(fn) {
  try {
    return { ok: true, value: fn() };
  } catch (error) {
    return { ok: false, error };
  }
}`,
    ),
    c(
      "medium",
      "custom-error",
      "Your own error class",
      'Create `ValidationError` extending `Error`, with a `field` property and `name` set to `"ValidationError"`.',
      js`class ValidationError {
  // your code
}`,
      [
        ["is an Error", 'assert.ok(new ValidationError("age", "bad") instanceof Error)'],
        [
          "keeps the field and message",
          'const e = new ValidationError("age", "bad"); assert.equal(e.field, "age"); assert.equal(e.message, "bad"); assert.equal(e.name, "ValidationError")',
        ],
      ],
      ["Call `super(message)` first."],
      js`class ValidationError extends Error {
  constructor(field, message) {
    super(message);
    this.name = "ValidationError";
    this.field = field;
  }
}`,
    ),
    c(
      "hard",
      "wrap-cause",
      "Keep the cause",
      'Write `loadConfig(text)` that parses JSON. On failure throw `Error("Invalid config")` whose `cause` is the original error.',
      js`function loadConfig(text) {
  return JSON.parse(text);
}`,
      [
        ["parses", 'assert.deepEqual(loadConfig("{\\"a\\":1}"), { a: 1 })'],
        [
          "wraps failures",
          'try { loadConfig("{"); assert.fail("should throw"); } catch (e) { assert.equal(e.message, "Invalid config"); assert.ok(e.cause instanceof SyntaxError); }',
        ],
      ],
      ["`new Error(message, { cause })`."],
      js`function loadConfig(text) {
  try {
    return JSON.parse(text);
  } catch (error) {
    throw new Error("Invalid config", { cause: error });
  }
}`,
    ),
  ],
  "errors-json-dates-regex/json": [
    c(
      "easy",
      "safe-parse",
      "Parse safely",
      "Write `parse(text, fallback)` that returns the fallback for invalid JSON.",
      js`function parse(text, fallback) {
  // your code
}`,
      [
        ["valid", 'assert.deepEqual(parse("[1]", null), [1])'],
        ["invalid", 'assert.equal(parse("nope", 7), 7)'],
      ],
      ["`JSON.parse` throws on bad input."],
      js`function parse(text, fallback) {
  try {
    return JSON.parse(text);
  } catch {
    return fallback;
  }
}`,
    ),
    c(
      "medium",
      "revive-dates",
      "Bring dates back",
      'Write `parseWithDates(text)` that turns ISO date strings like `"2024-01-31T00:00:00.000Z"` into `Date` objects.',
      js`function parseWithDates(text) {
  return JSON.parse(text);
}`,
      [
        [
          "revives a date",
          "const o = parseWithDates(JSON.stringify({ at: new Date(0) })); assert.ok(o.at instanceof Date); assert.equal(o.at.getTime(), 0)",
        ],
        ["leaves other strings", 'assert.equal(parseWithDates("{\\"a\\":\\"hi\\"}").a, "hi")'],
      ],
      ["`JSON.parse` accepts a reviver function `(key, value)`."],
      js`function parseWithDates(text) {
  const iso = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/;
  return JSON.parse(text, (key, value) => (typeof value === "string" && iso.test(value) ? new Date(value) : value));
}`,
    ),
    c(
      "hard",
      "stable-stringify",
      "Stable stringify",
      "Write `stableStringify(value)` that serialises like `JSON.stringify` but with object keys sorted at every level.",
      js`function stableStringify(value) {
  return JSON.stringify(value);
}`,
      [
        [
          "sorts keys",
          'assert.equal(stableStringify({ b: 1, a: { d: 2, c: 3 } }), "{\\"a\\":{\\"c\\":3,\\"d\\":2},\\"b\\":1}")',
        ],
        ["keeps array order", 'assert.equal(stableStringify([3, 1, { z: 1, a: 2 }]), "[3,1,{\\"a\\":2,\\"z\\":1}]")'],
      ],
      ["A replacer can return a new object with sorted keys."],
      js`function stableStringify(value) {
  return JSON.stringify(value, (key, v) =>
    v && typeof v === "object" && !Array.isArray(v)
      ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, v[k]]))
      : v,
  );
}`,
    ),
  ],
  "errors-json-dates-regex/dates-and-intl": [
    c(
      "easy",
      "days-between",
      "Days between",
      'Write `daysBetween(a, b)` for two `"YYYY-MM-DD"` strings.',
      js`function daysBetween(a, b) {
  // your code
}`,
      [
        ["one week", 'assert.equal(daysBetween("2024-01-01", "2024-01-08"), 7)'],
        ["across a leap day", 'assert.equal(daysBetween("2024-02-28", "2024-03-01"), 2)'],
      ],
      ["Date-only strings parse as UTC, so there is no daylight-saving drift."],
      js`function daysBetween(a, b) {
  return Math.round((new Date(b) - new Date(a)) / 86_400_000);
}`,
    ),
    c(
      "medium",
      "money",
      "Format money",
      "Write `money(amount, currency)` using `Intl.NumberFormat` with the `en-US` locale.",
      js`function money(amount, currency) {
  // your code
}`,
      [
        ["dollars", 'assert.equal(money(1234.5, "USD"), "$1,234.50")'],
        ["euros", 'assert.equal(money(2, "EUR"), "€2.00")'],
      ],
      ['Use `{ style: "currency", currency }`.'],
      js`function money(amount, currency) {
  return new Intl.NumberFormat("en-US", { style: "currency", currency }).format(amount);
}`,
    ),
    c(
      "hard",
      "add-months",
      "Add months safely",
      "Write `addMonths(date, n)` returning a new UTC date. 31 January plus one month is the **last day of February**, not early March.",
      js`function addMonths(date, n) {
  // your code
}`,
      [
        [
          "clamps to month end",
          'assert.equal(addMonths(new Date("2024-01-31T00:00:00Z"), 1).toISOString().slice(0, 10), "2024-02-29")',
        ],
        [
          "normal case",
          'assert.equal(addMonths(new Date("2024-03-15T00:00:00Z"), 2).toISOString().slice(0, 10), "2024-05-15")',
        ],
        [
          "does not mutate",
          'const d = new Date("2024-01-31T00:00:00Z"); addMonths(d, 1); assert.equal(d.toISOString().slice(0, 10), "2024-01-31")',
        ],
      ],
      ["Day 0 of the following month is the last day of this one."],
      js`function addMonths(date, n) {
  const out = new Date(date);
  const day = out.getUTCDate();
  out.setUTCDate(1);
  out.setUTCMonth(out.getUTCMonth() + n);
  const last = new Date(Date.UTC(out.getUTCFullYear(), out.getUTCMonth() + 1, 0)).getUTCDate();
  out.setUTCDate(Math.min(day, last));
  return out;
}`,
    ),
  ],
  "errors-json-dates-regex/regular-expressions": [
    c(
      "easy",
      "digits",
      "Find the numbers",
      "Write `numbers(text)` that returns every whole number in the text as numbers.",
      js`function numbers(text) {
  // your code
}`,
      [
        ["finds them", 'assert.deepEqual(numbers("a1 b22 c333"), [1, 22, 333])'],
        ["none", 'assert.deepEqual(numbers("abc"), [])'],
      ],
      ["`match` with the `g` flag returns all matches, or `null`."],
      js`function numbers(text) {
  return (text.match(/\d+/g) ?? []).map(Number);
}`,
    ),
    c(
      "medium",
      "parse-date",
      "Named groups",
      'Write `parseDate("2024-03-09")` returning `{ year, month, day }` as numbers, or `null` if the format is wrong.',
      js`function parseDate(text) {
  // your code
}`,
      [
        ["parses", 'assert.deepEqual(parseDate("2024-03-09"), { year: 2024, month: 3, day: 9 })'],
        ["rejects", 'assert.equal(parseDate("9/3/2024"), null); assert.equal(parseDate("x2024-03-09"), null)'],
      ],
      ["Anchor with `^` and `$` and use `(?<year>\\d{4})`."],
      js`function parseDate(text) {
  const m = text.match(/^(?<year>\d{4})-(?<month>\d{2})-(?<day>\d{2})$/);
  if (!m) return null;
  return { year: Number(m.groups.year), month: Number(m.groups.month), day: Number(m.groups.day) };
}`,
    ),
    c(
      "hard",
      "template",
      "Tiny template engine",
      "Write `render(template, data)` that replaces every `{{name}}` with `data.name`, leaving unknown names untouched.",
      js`function render(template, data) {
  // your code
}`,
      [
        ["replaces all", 'assert.equal(render("{{a}} and {{a}}, {{b}}", { a: 1, b: 2 }), "1 and 1, 2")'],
        ["keeps unknown", 'assert.equal(render("hi {{who}}", {}), "hi {{who}}")'],
      ],
      ["`replace` accepts a function for each match."],
      js`function render(template, data) {
  return template.replace(/\{\{(\w+)\}\}/g, (whole, key) => (Object.hasOwn(data, key) ? String(data[key]) : whole));
}`,
    ),
  ],
};
