/*
 * ============================================================
 *  CH 11 - Regular Expressions
 * ============================================================
 *
 *  THEORY:
 *  -------
 *  A regular expression (RegExp) is a pattern for matching text.
 *   Literal:     /ab+c/gi
 *   Constructor: new RegExp("ab+c", "gi")  (for dynamic patterns)
 *
 *  SYNTAX CHEAT SHEET:
 *  ┌──────────────┬──────────────────────────────────────────────┐
 *  │ .            │ any char except newline (unless `s` flag)    │
 *  │ \d \w \s     │ digit, word char [A-Za-z0-9_], whitespace    │
 *  │ \D \W \S     │ the negations                                │
 *  │ [abc] [^abc] │ character set / negated set                  │
 *  │ ^ $          │ start / end of input (or line with `m`)      │
 *  │ \b           │ word boundary                                │
 *  │ * + ?        │ 0+, 1+, 0 or 1 (greedy)                      │
 *  │ {n} {n,m}    │ exact / range count                          │
 *  │ *? +?        │ lazy (as few as possible)                    │
 *  │ (x) (?:x)    │ capturing / non-capturing group              │
 *  │ (?<name>x)   │ named group                                  │
 *  │ a|b          │ alternation                                  │
 *  │ (?=x) (?!x)  │ lookahead / negative lookahead               │
 *  │ (?<=x)(?<!x) │ lookbehind / negative lookbehind             │
 *  └──────────────┴──────────────────────────────────────────────┘
 *
 *  FLAGS: g (global), i (ignore case), m (multiline), s (dotAll),
 *         u (unicode), y (sticky), d (match indices), v (unicode sets)
 *
 *  KEY POINTS:
 *  -----------
 *  - A /g regex is STATEFUL (lastIndex) — reusing it with test() can
 *    give alternating true/false results.
 *  - Prefer matchAll() for iterating over all matches with groups.
 *  - Escape user input before building a RegExp from it.
 *  - Catastrophic backtracking (e.g. /(a+)+$/) can freeze a server
 *    (ReDoS) — keep patterns simple on untrusted input.
 * ============================================================
 */

// ─── 1. test() and match() ───────────────────────────────────

console.log(/hello/i.test("Hello World"));  // Output: true
console.log("2025-03-15".match(/\d+/));     // first match + details
// Output: [ '2025', index: 0, input: '2025-03-15', groups: undefined ]
console.log("2025-03-15".match(/\d+/g));    // Output: [ '2025', '03', '15' ]
console.log("abc".match(/\d/));             // Output: null

// ─── 2. CHARACTER CLASSES & QUANTIFIERS ──────────────────────

const pin = /^\d{6}$/;                      // exactly 6 digits
console.log(pin.test("411001"), pin.test("41100")); // Output: true false

const username = /^[a-z][a-z0-9_]{2,15}$/i;
console.log(username.test("dev_01"), username.test("1dev")); // Output: true false

// ─── 3. GREEDY vs LAZY ───────────────────────────────────────

const html = "<b>bold</b><i>italic</i>";
console.log(html.match(/<.+>/)[0]);   // Output: <b>bold</b><i>italic</i>  (greedy)
console.log(html.match(/<.+?>/)[0]);  // Output: <b>                      (lazy)

// ─── 4. CAPTURING & NAMED GROUPS ─────────────────────────────

const dateRe = /(?<year>\d{4})-(?<month>\d{2})-(?<day>\d{2})/;
const m = "Due: 2025-03-15".match(dateRe);
console.log(m[1], m.groups.month, m.groups.day); // Output: 2025 03 15

const { groups: { year } } = dateRe.exec("2024-12-01");
console.log(year); // Output: 2024

// ─── 5. replace WITH GROUPS & FUNCTIONS ──────────────────────

console.log("2025-03-15".replace(dateRe, "$<day>/$<month>/$<year>")); // Output: 15/03/2025
console.log("john smith".replace(/\b\w/g, (c) => c.toUpperCase()));  // Output: John Smith

// camelCase → kebab-case
console.log("backgroundColorDark".replace(/[A-Z]/g, (c) => "-" + c.toLowerCase()));
// Output: background-color-dark

// ─── 6. matchAll — ITERATE ALL MATCHES WITH GROUPS ───────────

const log = "user=alice id=7; user=bob id=9";
for (const { groups } of log.matchAll(/user=(?<user>\w+) id=(?<id>\d+)/g)) {
  console.log(groups.user, groups.id);
}
// Output: alice 7
//         bob 9

// ─── 7. FLAGS IN ACTION ──────────────────────────────────────

const text = "first line\nsecond line";
console.log(text.match(/^\w+/gm));         // Output: [ 'first', 'second' ]  (m: ^ per line)
console.log(/first.line/.test("first\nline"));  // Output: false
console.log(/first.line/s.test("first\nline")); // Output: true  (s: . matches \n)
console.log(/^.$/.test("👍"), /^.$/u.test("👍")); // Output: false true

// ─── 8. THE STATEFUL /g GOTCHA ───────────────────────────────

const globalRe = /a/g;
console.log(globalRe.test("a"), globalRe.test("a"), globalRe.test("a")); // Output: true false true
// lastIndex moved to 1 after the first match → second test starts past the end.

// ─── 9. LOOKAHEAD & LOOKBEHIND ───────────────────────────────

// Password: ≥8 chars, at least one digit and one uppercase letter
const strong = /^(?=.*\d)(?=.*[A-Z]).{8,}$/;
console.log(strong.test("weakpass"), strong.test("Str0ngPass")); // Output: false true

// Numbers preceded by ₹ (lookbehind)
console.log("₹500 and $20 and ₹75".match(/(?<=₹)\d+/g)); // Output: [ '500', '75' ]

// Thousand separators using lookahead
console.log("1234567".replace(/\B(?=(\d{3})+(?!\d))/g, ",")); // Output: 1,234,567

// ─── 10. split WITH REGEX ────────────────────────────────────

console.log("a, b;c  d".split(/[,;\s]+/)); // Output: [ 'a', 'b', 'c', 'd' ]

// ─── 11. BUILDING A REGEX FROM USER INPUT ────────────────────

const escapeRegExp = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const search = "1+1=2?";
const safe = new RegExp(escapeRegExp(search));
console.log(safe.test("is 1+1=2? yes")); // Output: true
// (Newer runtimes also ship RegExp.escape() for this.)

// ─── 12. PRACTICAL VALIDATORS ────────────────────────────────

const patterns = {
  email: /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/,   // pragmatic, not RFC-perfect
  hexColor: /^#(?:[0-9a-f]{3}){1,2}$/i,
  slug: /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
};
console.log(patterns.email.test("dev@site.io"));   // Output: true
console.log(patterns.hexColor.test("#E6FF00"));    // Output: true
console.log(patterns.slug.test("hello-world-2"));  // Output: true
console.log(patterns.slug.test("Hello World"));    // Output: false
