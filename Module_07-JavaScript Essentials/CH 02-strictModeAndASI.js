/*
 * ============================================================
 *  CH 02 - Strict Mode, ASI (Semicolons) & Comments
 * ============================================================
 *
 *  THEORY:
 *  -------
 *  STRICT MODE ("use strict") is an opt-in, safer variant of JS that
 *  turns silent mistakes into errors.
 *
 *  HOW TO ENABLE:
 *   - "use strict"; as the first statement of a file or function
 *   - AUTOMATIC inside ES modules (import/export) and class bodies
 *
 *  WHAT STRICT MODE CHANGES:
 *  ┌──────────────────────────────────┬──────────────┬────────────────┐
 *  │ Situation                        │ Sloppy mode  │ Strict mode    │
 *  ├──────────────────────────────────┼──────────────┼────────────────┤
 *  │ Assign to undeclared variable    │ auto-global  │ ReferenceError │
 *  │ `this` in plain function call    │ globalThis   │ undefined      │
 *  │ Write to read-only property      │ silently fail│ TypeError      │
 *  │ Duplicate parameter names        │ allowed      │ SyntaxError    │
 *  │ delete on non-configurable prop  │ false        │ TypeError      │
 *  │ `with` statement                 │ allowed      │ SyntaxError    │
 *  │ Octal literal 010                │ 8            │ SyntaxError    │
 *  └──────────────────────────────────┴──────────────┴────────────────┘
 *
 *  ASI — AUTOMATIC SEMICOLON INSERTION:
 *  ------------------------------------
 *  The parser inserts a `;` when a line break is followed by a token that
 *  cannot continue the statement. Pitfalls:
 *   1. `return` followed by a newline → `return;` (returns undefined)
 *   2. A line starting with ( [ ` + - / may JOIN the previous line
 *
 *  KEY POINTS:
 *  -----------
 *  - Prefer always-semicolons OR a linter/formatter (Prettier) that
 *    guards the "no-semicolon" style.
 *  - Modern code (ESM, classes) is strict by default.
 * ============================================================
 */

// ─── 1. STRICT MODE: NO ACCIDENTAL GLOBALS ───────────────────

function sloppyAssign() {
  accidental = 10; // sloppy → creates a global variable
}
sloppyAssign();
console.log(globalThis.accidental); // Output: 10
delete globalThis.accidental;

function strictAssign() {
  "use strict";
  try {
    undeclaredVar = 10; // eslint-disable-line no-undef
  } catch (e) {
    console.log(e.name); // Output: ReferenceError
  }
}
strictAssign();

// ─── 2. STRICT MODE: `this` IN PLAIN CALLS ───────────────────

function sloppyThis() {
  return this === globalThis;
}
function strictThis() {
  "use strict";
  return this;
}
console.log(sloppyThis()); // Output: true
console.log(strictThis()); // Output: undefined

// ─── 3. STRICT MODE: READ-ONLY WRITES THROW ──────────────────

(function () {
  "use strict";
  const frozen = Object.freeze({ a: 1 });
  try {
    frozen.a = 2;
  } catch (e) {
    console.log(e.constructor.name); // Output: TypeError
  }
})();

// Sloppy: the same write silently fails
const frozenSloppy = Object.freeze({ a: 1 });
frozenSloppy.a = 2;
console.log(frozenSloppy.a); // Output: 1

// ─── 4. ASI PITFALL #1: return + NEWLINE ─────────────────────

function getConfigBroken() {
  return // ASI inserts ; here!
  {
    port: 3000 // parsed as a BLOCK with a label "port:" — dead code
  };
}
function getConfigFixed() {
  return {
    port: 3000,
  };
}
console.log(getConfigBroken()); // Output: undefined
console.log(getConfigFixed());  // Output: { port: 3000 }

// ─── 5. ASI PITFALL #2: LINE STARTING WITH ( OR [ ───────────

const a = 1
const b = a
;[1, 2].forEach((n) => console.log("n =", n)) // leading ; protects us
// Output: n = 1
//         n = 2
// Without the leading ";" the parser would read: `const b = a[1, 2].forEach(...)`

// ─── 6. COMMENTS ─────────────────────────────────────────────

// Single-line comment
/* Multi-line
   comment */
/**
 * JSDoc comment — editors & TypeScript read these for types and docs.
 * @param {number} x
 * @returns {number}
 */
function double(x) {
  return x * 2;
}
console.log(double(b)); // Output: 2
