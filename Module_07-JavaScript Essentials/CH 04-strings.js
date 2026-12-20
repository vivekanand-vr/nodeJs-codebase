/*
 * ============================================================
 *  CH 04 - Strings in Depth
 * ============================================================
 *
 *  THEORY:
 *  -------
 *  A string is an IMMUTABLE sequence of UTF-16 code units. Every
 *  "modifying" method returns a NEW string.
 *
 *  THREE WAYS TO WRITE STRINGS:
 *   'single'   "double"   `template ${expr}`  (multi-line + interpolation)
 *
 *  METHOD CHEAT SHEET:
 *  ┌──────────────────────────┬───────────────────────────────────────┐
 *  │ Access                   │ at(i), charAt(i), [i], codePointAt(i) │
 *  │ Search                   │ includes, startsWith, endsWith,       │
 *  │                          │ indexOf, lastIndexOf, search          │
 *  │ Extract                  │ slice(s,e), substring(s,e)            │
 *  │ Transform                │ toUpperCase, toLowerCase, trim*,      │
 *  │                          │ padStart, padEnd, repeat, normalize   │
 *  │ Replace                  │ replace, replaceAll                   │
 *  │ Split / join             │ split(sep), Array.join(sep)           │
 *  └──────────────────────────┴───────────────────────────────────────┘
 *
 *  KEY POINTS:
 *  -----------
 *  - .length counts UTF-16 code units, NOT visible characters. Emoji and
 *    many symbols use 2 units ("surrogate pairs").
 *  - slice() supports negative indices; substring() swaps/clamps them.
 *  - replace() with a string replaces only the FIRST match.
 *  - Tagged templates let a function process a template literal.
 * ============================================================
 */

// ─── 1. IMMUTABILITY ─────────────────────────────────────────

const word = "hello";
word[0] = "H";          // silently ignored (TypeError in strict mode)
console.log(word);      // Output: hello
console.log(word.toUpperCase(), word); // Output: HELLO hello

// ─── 2. ACCESSING CHARACTERS ─────────────────────────────────

const lang = "JavaScript";
console.log(lang[0], lang.charAt(4)); // Output: J S
console.log(lang.at(-1));             // Output: t  (negative index!)
console.log(lang[-1]);                // Output: undefined
console.log(lang[99], lang.charAt(99) === ""); // Output: undefined true

// ─── 3. SEARCHING ────────────────────────────────────────────

const sentence = "The quick brown fox";
console.log(sentence.includes("quick"));   // Output: true
console.log(sentence.startsWith("The"));   // Output: true
console.log(sentence.endsWith("fox"));     // Output: true
console.log(sentence.indexOf("o"));        // Output: 12
console.log(sentence.lastIndexOf("o"));    // Output: 17
console.log(sentence.indexOf("cat"));      // Output: -1

// ─── 4. slice vs substring ───────────────────────────────────

const s = "abcdef";
console.log(s.slice(1, 4));      // Output: bcd
console.log(s.slice(-3));        // Output: def
console.log(s.substring(4, 1));  // Output: bcd  (arguments swapped)
console.log(s.substring(-3));    // Output: abcdef (negatives become 0)

// ─── 5. TRANSFORMING ─────────────────────────────────────────

console.log("  padded  ".trim() + "|");    // Output: padded|
console.log("  padded  ".trimStart() + "|"); // Output: padded  |
console.log("7".padStart(3, "0"));         // Output: 007
console.log("ab".repeat(3));               // Output: ababab
console.log("a-b-c".replace("-", "+"));    // Output: a+b-c   (first only)
console.log("a-b-c".replaceAll("-", "+")); // Output: a+b+c
console.log("a-b-c".replace(/-/g, "_"));   // Output: a_b_c   (regex + g flag)

// ─── 6. SPLIT & JOIN ─────────────────────────────────────────

const csv = "id,name,role";
const cols = csv.split(",");
console.log(cols);                 // Output: [ 'id', 'name', 'role' ]
console.log(cols.join(" | "));     // Output: id | name | role
console.log("hi".split(""));       // Output: [ 'h', 'i' ]

// Reverse a (simple, ASCII) string
console.log("stressed".split("").reverse().join("")); // Output: desserts

// ─── 7. UNICODE & LENGTH PITFALLS ────────────────────────────

const emoji = "👍";
console.log(emoji.length);          // Output: 2  (surrogate pair)
console.log([...emoji].length);     // Output: 1  (spread iterates code points)
console.log("👍ok".split("").length); // Output: 4 — split breaks the emoji
console.log([..."👍ok"].length);    // Output: 3

// Normalization: é can be 1 code point or e + combining accent
const e1 = "\u00e9";
const e2 = "e\u0301";
console.log(e1 === e2);                                // Output: false
console.log(e1.normalize() === e2.normalize());        // Output: true

// Locale-aware comparison & case
console.log(["b", "a", "C"].sort());                           // Output: [ 'C', 'a', 'b' ]
console.log(["b", "a", "C"].sort((x, y) => x.localeCompare(y))); // Output: [ 'a', 'b', 'C' ]

// ─── 8. TEMPLATE LITERALS ────────────────────────────────────

const user = { name: "Asha", items: 3 };
console.log(`Hi ${user.name}, you have ${user.items * 2} points`);
// Output: Hi Asha, you have 6 points

const multi = `line 1
line 2`;
console.log(multi.split("\n").length); // Output: 2

// ─── 9. TAGGED TEMPLATES ─────────────────────────────────────

// The tag receives the literal parts and the evaluated values separately.
function highlight(strings, ...values) {
  return strings.reduce(
    (out, str, i) => out + str + (i < values.length ? `[${values[i]}]` : ""),
    ""
  );
}
console.log(highlight`User ${user.name} has ${user.items} items`);
// Output: User [Asha] has [3] items

// String.raw is a built-in tag that skips escape processing
console.log(String.raw`C:\new\table`); // Output: C:\new\table

// Real-world use: escaping values to prevent HTML injection
const escapeHtml = (v) =>
  String(v).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const safeHtml = (strings, ...vals) =>
  strings.reduce((o, str, i) => o + str + (i < vals.length ? escapeHtml(vals[i]) : ""), "");
console.log(safeHtml`<p>${"<script>alert(1)</script>"}</p>`);
// Output: <p>&lt;script&gt;alert(1)&lt;/script&gt;</p>
