/*
 * ============================================================
 *  CH 10 - Modules: ES Modules vs CommonJS
 * ============================================================
 *
 *  Run with:  node "CH 10-modulesEsmVsCommonJS.mjs"
 *  (.mjs = always ESM, .cjs = always CommonJS, .js = decided by the
 *   nearest package.json "type": "module" | "commonjs")
 *
 *  THEORY:
 *  -------
 *  A module is a file with its OWN scope that explicitly exports what
 *  others may use. JS has two module systems:
 *
 *  ┌────────────────────┬───────────────────────────┬───────────────────────────┐
 *  │                    │ CommonJS (CJS)            │ ES Modules (ESM)          │
 *  ├────────────────────┼───────────────────────────┼───────────────────────────┤
 *  │ Syntax             │ require / module.exports  │ import / export           │
 *  │ Loading            │ synchronous, at runtime   │ async; parsed statically  │
 *  │ Bindings           │ value COPY of exports obj │ LIVE read-only bindings   │
 *  │ Top-level this     │ module.exports            │ undefined                 │
 *  │ Strict mode        │ opt-in                    │ always                    │
 *  │ Top-level await    │ ✗                         │ ✓                         │
 *  │ Tree-shaking       │ hard                      │ easy (static structure)   │
 *  │ __dirname/filename │ ✓                         │ import.meta.dirname/url   │
 *  │ Where              │ Node legacy, many npm pkgs│ browsers, modern Node     │
 *  └────────────────────┴───────────────────────────┴───────────────────────────┘
 *
 *  EXPORT FORMS:
 *   export const x = 1;          export function f() {}
 *   export default value;        export { a as b };
 *   export * from "./mod.js";    export { default as Thing } from "./t.js";
 *
 *  IMPORT FORMS:
 *   import def from "./m.js";            import { a, b as c } from "./m.js";
 *   import * as ns from "./m.js";        import "./side-effect.js";
 *   import data from "./x.json" with { type: "json" };
 *
 *  KEY POINTS:
 *  -----------
 *  - ESM imports are HOISTED and evaluated before the module body runs.
 *  - Imported bindings are read-only: `counter = 5` → TypeError.
 *  - Each module is evaluated ONCE and cached (singleton behaviour).
 *  - ESM can import CJS (default = module.exports). CJS can load ESM
 *    via dynamic import(), or require() in recent Node versions.
 *  - In ESM, relative imports need the FILE EXTENSION.
 * ============================================================
 */

// ─── 1. NAMED, DEFAULT & NAMESPACE IMPORTS ───────────────────

import multiply, { add, PI as pi } from "./modules-demo/math.mjs";
import * as MathNS from "./modules-demo/math.mjs";

console.log(add(2, 3), multiply(2, 3), pi); // Output: 5 6 3.14159
console.log(Object.keys(MathNS));
// Output: [ 'PI', 'add', 'counter', 'default', 'increment' ]
console.log(MathNS.default === multiply);   // Output: true

// ─── 2. LIVE BINDINGS (ESM) ──────────────────────────────────

import { counter, increment } from "./modules-demo/math.mjs";
console.log(counter); // Output: 0
increment();
increment();
console.log(counter); // Output: 2  ← the import reflects the exporter's variable

try {
  // eslint-disable-next-line no-import-assign
  counter = 10;
} catch (e) {
  console.log(e.constructor.name); // Output: TypeError (imports are read-only)
}

// ─── 3. COPIED VALUES (CommonJS) ─────────────────────────────

import legacy from "./modules-demo/legacy.cjs"; // ESM can import CJS (default = module.exports)
legacy.increment();
legacy.increment();
console.log(legacy.counter, legacy.getCounter()); // Output: 0 2  ← stale copy vs real value
console.log(legacy.greet("ESM"));                 // Output: Hello from CommonJS, ESM

// ─── 4. require() INSIDE ESM ─────────────────────────────────

import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const sameLegacy = require("./modules-demo/legacy.cjs");
console.log(sameLegacy === legacy); // Output: true (modules are cached singletons)

// ─── 5. JSON IMPORTS (import attributes) ─────────────────────

import config from "./modules-demo/config.json" with { type: "json" };
console.log(config.features.length); // Output: 3

// ─── 6. import.meta ──────────────────────────────────────────

console.log(import.meta.url.startsWith("file://"));          // Output: true
console.log(typeof import.meta.dirname, typeof import.meta.filename); // Output: string string
console.log(typeof __dirname);                               // Output: undefined (CJS-only global)

// ─── 7. MODULE SCOPE & STRICTNESS ────────────────────────────

console.log(this);                  // Output: undefined (top-level this in ESM)
var notGlobal = "scoped";
console.log(globalThis.notGlobal);  // Output: undefined (top-level var is module-scoped)
console.log((function () { return this; })()); // Output: undefined (always strict)

// ─── 8. IMPORT HOISTING ──────────────────────────────────────

// `add` was usable on line 1 of the body even though some imports appear
// lower in the file: ALL static imports are resolved & evaluated first.

// ─── 9. CommonJS CHEAT SHEET (for reference) ─────────────────

/*
   // math.cjs
   const PI = 3.14;
   function add(a, b) { return a + b; }
   module.exports = { PI, add };        // replace the exports object
   // or: exports.add = add;            // add to it (never reassign `exports`)

   // main.cjs
   const { add } = require("./math.cjs");
   const path = require("node:path");
   console.log(__dirname, __filename);

   Gotcha: `exports = { add }` breaks the link with module.exports — nothing exported!
*/

// ─── 10. BARREL FILES (re-exports) ───────────────────────────

/*
   // services/index.js
   export * from "./user.service.js";
   export { default as OrderService } from "./order.service.js";

   Pros: tidy imports.  Cons: can hurt tree-shaking & cause circular imports.
*/
