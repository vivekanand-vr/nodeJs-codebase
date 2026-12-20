/*
 * ============================================================
 *  CH 11 - Dynamic import(), Top-Level Await & Circular Imports
 * ============================================================
 *
 *  Run with:  node "CH 11-dynamicImportAndTopLevelAwait.mjs"
 *
 *  THEORY:
 *  -------
 *  DYNAMIC import(specifier) loads a module AT RUNTIME and returns a
 *  Promise of its namespace object. It works in both ESM and CommonJS.
 *
 *  WHEN TO USE IT:
 *   - Code splitting / lazy loading (load a heavy chart lib on click)
 *   - Conditional loading (polyfills, feature flags, locale files)
 *   - Plugin systems (module path decided at runtime)
 *   - Loading ESM from CommonJS
 *
 *  TOP-LEVEL AWAIT (ESM only):
 *   `await` directly in module scope. Importers of this module WAIT until
 *   it finishes evaluating — great for config/DB bootstrapping, but a
 *   slow top-level await delays every module that depends on it.
 *
 *  STATIC vs DYNAMIC:
 *  ┌──────────────────────────┬───────────────────────────────────┐
 *  │ import x from "./a.js"   │ hoisted, static string, analysable│
 *  │                          │ by bundlers, always loaded        │
 *  │ await import("./a.js")   │ anywhere, any expression, lazy,   │
 *  │                          │ creates a separate chunk in apps  │
 *  └──────────────────────────┴───────────────────────────────────┘
 *
 *  KEY POINTS:
 *  -----------
 *  - The default export is at `.default` on the namespace object.
 *  - Modules are cached: importing twice returns the SAME namespace.
 *  - Circular imports work in ESM but a binding accessed before it is
 *    initialised throws ReferenceError (TDZ).
 * ============================================================
 */

// ─── 1. TOP-LEVEL AWAIT ──────────────────────────────────────

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
await sleep(10);
console.log("module body continued after top-level await"); // Output: module body continued after top-level await

// Realistic use: load config before anything else runs
const config = await Promise.resolve({ db: "postgres://localhost/app", retries: 3 });
console.log(config.retries); // Output: 3

// ─── 2. BASIC DYNAMIC IMPORT ─────────────────────────────────

const math = await import("./modules-demo/math.mjs");
console.log(math.add(1, 2), math.default(3, 4)); // Output: 3 12

// Destructure the namespace
const { PI, default: multiply } = await import("./modules-demo/math.mjs");
console.log(PI, multiply(2, 2)); // Output: 3.14159 4

// ─── 3. CACHING — SAME INSTANCE EVERY TIME ───────────────────

const again = await import("./modules-demo/math.mjs");
console.log(again === math); // Output: true

// ─── 4. CONDITIONAL / LAZY LOADING ───────────────────────────

async function getFormatter(needsFancy) {
  if (!needsFancy) return (s) => s;
  const mod = await import("./modules-demo/plugins/uppercase.mjs"); // loaded only when needed
  return mod.default;
}
console.log((await getFormatter(false))("plain")); // Output: plain
console.log((await getFormatter(true))("fancy"));  // Output: FANCY

// ─── 5. PLUGIN SYSTEM (runtime module paths) ─────────────────

const enabledPlugins = ["uppercase", "reverse"]; // e.g. from a config file
const plugins = await Promise.all(
  enabledPlugins.map((p) => import(`./modules-demo/plugins/${p}.mjs`))
);
const pipeline = plugins.reduce((text, plugin) => plugin.default(text), "hello");
console.log(plugins.map((p) => p.name), pipeline); // Output: [ 'uppercase', 'reverse' ] OLLEH

// ─── 6. HANDLING LOAD FAILURES ───────────────────────────────

try {
  await import("./modules-demo/plugins/does-not-exist.mjs");
} catch (e) {
  console.log(e.code); // Output: ERR_MODULE_NOT_FOUND
}

// ─── 7. FALLBACKS ────────────────────────────────────────────

async function loadWithFallback(primary, fallback) {
  try {
    return await import(primary);
  } catch {
    return import(fallback);
  }
}
const fb = await loadWithFallback("./modules-demo/nope.mjs", "./modules-demo/plugins/reverse.mjs");
console.log(fb.name); // Output: reverse

// ─── 8. IMPORTING BUILT-INS DYNAMICALLY ──────────────────────

const { platform } = await import("node:os");
console.log(typeof platform()); // Output: string

// ─── 9. FROM COMMONJS (reference) ────────────────────────────

/*
   // index.cjs — CommonJS can't use static `import`, but can do:
   (async () => {
     const { default: chalk } = await import("chalk"); // ESM-only package
   })();
*/

// ─── 10. FRONTEND: CODE SPLITTING (reference) ────────────────

/*
   button.addEventListener("click", async () => {
     const { renderChart } = await import("./heavy-chart.js"); // separate bundle chunk
     renderChart(data);
   });

   // React:  const Chart = React.lazy(() => import("./Chart"));
   // Next.js: const Chart = dynamic(() => import("./Chart"), { ssr: false });
*/

// ─── 11. CIRCULAR IMPORTS (concept) ──────────────────────────

/*
   // a.mjs                          // b.mjs
   import { b } from "./b.mjs";      import { a } from "./a.mjs";
   export const a = "A";             console.log(a); // ReferenceError: TDZ!
                                     export const b = "B";

   Running a.mjs → evaluates b.mjs FIRST (a's dependency), while `a` is
   still uninitialised. Fixes: move shared code into a third module,
   use functions (hoisted) instead of top-level values, or lazy access.
*/
