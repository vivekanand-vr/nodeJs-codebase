/*
 * ============================================================
 *  CH 03 - Numbers, Math & BigInt
 * ============================================================
 *
 *  THEORY:
 *  -------
 *  JS has ONE number type for integers and decimals: a 64-bit IEEE-754
 *  double-precision float. Plus `bigint` for arbitrary-size integers.
 *
 *  IEEE-754 CONSEQUENCES:
 *  ----------------------
 *  - Decimal fractions like 0.1 cannot be stored exactly in binary →
 *    0.1 + 0.2 === 0.30000000000000004
 *  - Integers are only exact up to 2^53 - 1 (Number.MAX_SAFE_INTEGER)
 *  - There is +0 and -0, Infinity, -Infinity and NaN
 *
 *  USEFUL CONSTANTS:
 *  ┌──────────────────────────┬────────────────────────────────┐
 *  │ Number.MAX_SAFE_INTEGER  │ 9007199254740991  (2^53 - 1)   │
 *  │ Number.MIN_SAFE_INTEGER  │ -9007199254740991              │
 *  │ Number.EPSILON           │ 2.220446049250313e-16          │
 *  │ Number.MAX_VALUE         │ ~1.79e308                      │
 *  └──────────────────────────┴────────────────────────────────┘
 *
 *  KEY POINTS:
 *  -----------
 *  - Never compare floats with === ; use an epsilon tolerance.
 *  - For money, store integer cents (or use a decimal library).
 *  - toFixed() returns a STRING and rounds (with float quirks).
 *  - BigInt cannot be mixed with Number in arithmetic (TypeError).
 * ============================================================
 */

// ─── 1. FLOATING POINT PRECISION ─────────────────────────────

console.log(0.1 + 0.2);            // Output: 0.30000000000000004
console.log(0.1 + 0.2 === 0.3);    // Output: false

const nearlyEqual = (x, y) => Math.abs(x - y) < Number.EPSILON;
console.log(nearlyEqual(0.1 + 0.2, 0.3)); // Output: true

// Money: work in integer cents
const priceCents = 1999 + 1;
console.log((priceCents / 100).toFixed(2)); // Output: 20.00

// ─── 2. SAFE INTEGERS ────────────────────────────────────────

console.log(Number.MAX_SAFE_INTEGER);                      // Output: 9007199254740991
console.log(Number.MAX_SAFE_INTEGER + 1 === Number.MAX_SAFE_INTEGER + 2); // Output: true (!)
console.log(Number.isSafeInteger(2 ** 53));                // Output: false

// ─── 3. NUMBER CHECKS ────────────────────────────────────────

console.log(Number.isInteger(5.0));     // Output: true
console.log(Number.isInteger(5.5));     // Output: false
console.log(Number.isFinite("5"));      // Output: false  — no coercion
console.log(isFinite("5"));             // Output: true   — global version coerces
console.log(Number.isNaN(NaN));         // Output: true

// ─── 4. ROUNDING & FORMATTING ────────────────────────────────

console.log(Math.round(2.5), Math.round(-2.5)); // Output: 3 -2  (rounds toward +∞ on .5)
console.log(Math.floor(-2.5), Math.ceil(-2.5)); // Output: -3 -2
console.log(Math.trunc(-2.9));                  // Output: -2
console.log((1.005).toFixed(2));                // Output: 1.00  (1.005 is really 1.00499...)
console.log((1234.5678).toFixed(1));            // Output: 1234.6
console.log(typeof (3.14159).toFixed(2));       // Output: string
console.log((255).toString(16), (255).toString(2)); // Output: ff 11111111
console.log(1_000_000);                         // Output: 1000000 (numeric separators)

// Locale-aware formatting
const inr = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" });
console.log(inr.format(1234567.891)); // Output: ₹12,34,567.89
const compact = new Intl.NumberFormat("en", { notation: "compact" });
console.log(compact.format(1530000));  // Output: 1.5M

// ─── 5. THE Math OBJECT ──────────────────────────────────────

console.log(Math.max(3, 9, 1), Math.min(3, 9, 1)); // Output: 9 1
console.log(Math.max(...[4, 8, 2]));               // Output: 8
console.log(Math.max());                           // Output: -Infinity
console.log(Math.abs(-7), Math.sign(-7));          // Output: 7 -1
console.log(Math.pow(2, 10), 2 ** 10);             // Output: 1024 1024
console.log(Math.sqrt(81), Math.cbrt(27));         // Output: 9 3
console.log(Math.hypot(3, 4));                     // Output: 5

// Random integer in [min, max]
const randInt = (min, max) => Math.floor(Math.random() * (max - min + 1)) + min;
const r = randInt(1, 6);
console.log(r >= 1 && r <= 6); // Output: true

// Clamp helper
const clamp = (n, lo, hi) => Math.min(Math.max(n, lo), hi);
console.log(clamp(150, 0, 100)); // Output: 100

// ─── 6. SPECIAL VALUES ───────────────────────────────────────

console.log(1 / 0, -1 / 0);       // Output: Infinity -Infinity
console.log(0 / 0);               // Output: NaN
console.log(-0 === 0);            // Output: true
console.log(Object.is(-0, 0));    // Output: false
console.log(1 / -0);              // Output: -Infinity

// ─── 7. BIGINT ───────────────────────────────────────────────

const big = 2n ** 64n;
console.log(big);                 // Output: 18446744073709551616n
console.log(typeof big);          // Output: bigint
console.log(9007199254740993n + 1n); // Output: 9007199254740994n (exact!)
console.log(7n / 2n);             // Output: 3n — integer division truncates

try {
  console.log(1n + 1);            // mixing types
} catch (e) {
  console.log(e.name);            // Output: TypeError
}
console.log(1n + BigInt(1));      // Output: 2n
console.log(Number(10n) + 1);     // Output: 11
console.log(1n == 1, 1n === 1);   // Output: true false
