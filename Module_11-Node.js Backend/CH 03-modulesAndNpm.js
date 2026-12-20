/*
 * ============================================================
 *  CH 03 - Modules in Node (require internals) & npm / semver
 * ============================================================
 *
 *  THEORY:
 *  -------
 *  (ESM vs CommonJS syntax is covered in Module_08 CH 10. Here we look
 *   at HOW Node finds and loads modules, and how npm manages packages.)
 *
 *  THE COMMONJS MODULE WRAPPER — every .cjs/.js(CJS) file is run as:
 *    (function (exports, require, module, __filename, __dirname) {
 *       // your code
 *    });
 *  → that's why top-level variables are private and those 5 names exist.
 *
 *  require(X) RESOLUTION ORDER:
 *   1. Core module?          require("fs") / require("node:fs")
 *   2. Starts with ./ ../ /  → file: X, X.js, X.json, X.node,
 *                               then directory: X/package.json "main"
 *                               (or "exports"), X/index.js
 *   3. Otherwise             → node_modules/X, walking UP parent folders
 *  Then the result is CACHED in require.cache (one instance per path).
 *
 *  package.json ESSENTIALS:
 *  ┌──────────────────┬───────────────────────────────────────────────┐
 *  │ name / version   │ identity (version follows SemVer)             │
 *  │ type             │ "module" (ESM) | "commonjs" (default)         │
 *  │ main / exports   │ entry points (exports also restricts imports) │
 *  │ scripts          │ npm run <name>  (pre/post hooks)              │
 *  │ dependencies     │ needed at runtime                             │
 *  │ devDependencies  │ build/test only (typescript, vitest)          │
 *  │ peerDependencies │ host must provide it (react for a UI lib)     │
 *  │ engines          │ supported Node versions                       │
 *  │ bin              │ CLI executables                               │
 *  └──────────────────┴───────────────────────────────────────────────┘
 *
 *  SEMVER  MAJOR.MINOR.PATCH  (breaking.feature.fix)
 *   ^1.4.2 → >=1.4.2 <2.0.0  (default npm install; allows minor+patch)
 *   ~1.4.2 → >=1.4.2 <1.5.0  (patch only)
 *   ^0.4.2 → >=0.4.2 <0.5.0  (0.x: minor is treated as breaking!)
 *   1.4.2  → exactly that version
 *
 *  KEY POINTS:
 *  -----------
 *  - COMMIT the lockfile (package-lock.json); use `npm ci` in CI/Docker
 *    for reproducible installs.
 *  - `npx` runs a package binary without installing it globally.
 *  - Run `npm audit` / Dependabot / Renovate to track vulnerable deps.
 * ============================================================
 */

const path = require("node:path");
const Module = require("node:module");

// ─── 1. THE MODULE WRAPPER IS REAL ───────────────────────────

console.log(typeof exports, typeof require, typeof module); // Output: object function object
console.log(path.basename(__filename));                     // Output: CH 03-modulesAndNpm.js
console.log(arguments.length);                              // Output: 5  ← the wrapper's 5 arguments!
console.log(this === module.exports);                       // Output: true

// ─── 2. CORE MODULES & THE node: PREFIX ──────────────────────

console.log(Module.isBuiltin("fs"), Module.isBuiltin("node:test"), Module.isBuiltin("express"));
// Output: true true false
console.log(require("fs") === require("node:fs")); // Output: true

// ─── 3. RESOLUTION ───────────────────────────────────────────

console.log(require.resolve("node:path"));              // Output: node:path
try {
  require.resolve("definitely-not-installed-pkg");
} catch (e) {
  console.log(e.code);                                  // Output: MODULE_NOT_FOUND
}
// Where Node would look for a bare package name from this file:
console.log(require.resolve.paths("lodash").slice(0, 2).map((p) => path.basename(path.dirname(p)) + "/node_modules"));
// Output: [ 'Module_11-Node.js Backend/node_modules', 'nodeJs-codebase/node_modules' ]

// ─── 4. THE REQUIRE CACHE (modules are singletons) ───────────

const fs = require("node:fs");
const os = require("node:os");
const tmpFile = path.join(os.tmpdir(), `counter-${process.pid}.js`);
fs.writeFileSync(tmpFile, "let count = 0; module.exports = { inc: () => ++count };");

const a = require(tmpFile);
const b = require(tmpFile);
a.inc();
console.log(a === b, b.inc()); // Output: true 2  (same cached instance)

delete require.cache[require.resolve(tmpFile)]; // force a fresh load (hot-reload tools do this)
const c = require(tmpFile);
console.log(c === a, c.inc()); // Output: false 1
fs.unlinkSync(tmpFile);

// ─── 5. JSON REQUIRE ─────────────────────────────────────────

const jsonFile = path.join(os.tmpdir(), `cfg-${process.pid}.json`);
fs.writeFileSync(jsonFile, '{"name":"api","version":"2.3.1"}');
console.log(require(jsonFile).version); // Output: 2.3.1
fs.unlinkSync(jsonFile);

// ─── 6. module.exports vs exports ────────────────────────────

/*
   exports.a = 1;              ✅ adds to module.exports (same object)
   module.exports = { a: 1 };  ✅ replaces the export object
   exports = { a: 1 };         ❌ just rebinds a local variable → exports nothing
*/
console.log(exports === module.exports); // Output: true

// ─── 7. A MINI SEMVER CHECKER ────────────────────────────────

const parse = (v) => v.split(".").map(Number);
const cmp = (a, b) => {
  for (let i = 0; i < 3; i++) if (a[i] !== b[i]) return a[i] - b[i];
  return 0;
};
function satisfies(version, range) {
  const v = parse(version);
  const op = range[0] === "^" || range[0] === "~" ? range[0] : "=";
  const base = parse(op === "=" ? range : range.slice(1));
  if (op === "=") return cmp(v, base) === 0;
  if (cmp(v, base) < 0) return false;
  if (op === "~") return v[0] === base[0] && v[1] === base[1];
  // caret: lock the left-most non-zero part
  if (base[0] > 0) return v[0] === base[0];
  if (base[1] > 0) return v[0] === 0 && v[1] === base[1];
  return v[0] === 0 && v[1] === 0 && v[2] === base[2];
}
const checks = [
  ["1.9.0", "^1.4.2"], ["2.0.0", "^1.4.2"], ["1.4.9", "~1.4.2"], ["1.5.0", "~1.4.2"],
  ["0.4.9", "^0.4.2"], ["0.5.0", "^0.4.2"],
];
for (const [v, r] of checks) console.log(`${v} satisfies ${r}:`, satisfies(v, r));
// Output: true, false, true, false, true, false

// ─── 8. npm COMMAND CHEAT SHEET (reference) ──────────────────

/*
   npm init -y                     create package.json
   npm i express                   add a runtime dependency (^ range)
   npm i -D typescript vitest      add dev dependencies
   npm i -E zod                    exact version (no ^)
   npm ci                          clean install from the lockfile (CI/Docker)
   npm run build                   run a script ("prebuild"/"postbuild" hooks)
   npm outdated / npm update       see / apply allowed upgrades
   npm ls express                  why is this installed? (dependency tree)
   npm audit [fix]                 known vulnerabilities
   npm pack / npm publish          build tarball / publish
   npx tsc --init                  run a package's binary
   npm link                        test a local package in another project
   Workspaces: "workspaces": ["packages/*"] for monorepos
*/

// ─── 9. "exports" FIELD (reference) ──────────────────────────

/*
   {
     "name": "my-lib",
     "type": "module",
     "exports": {
       ".":        { "types": "./dist/index.d.ts", "import": "./dist/index.js", "require": "./dist/index.cjs" },
       "./utils":  "./dist/utils.js"
     }
   }
   → consumers can import "my-lib" and "my-lib/utils" but NOT private files
     like "my-lib/dist/internal.js" (ERR_PACKAGE_PATH_NOT_EXPORTED).
*/
