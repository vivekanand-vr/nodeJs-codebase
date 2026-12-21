/*
 * ============================================================
 *  CH 16 - Bundlers & Tooling: What Vite/webpack/esbuild Actually Do
 * ============================================================
 *
 *  THEORY:
 *  -------
 *  A bundler turns your many source modules into a few optimised files
 *  the browser can load fast.
 *
 *   entry.js ─► resolve imports ─► build MODULE GRAPH ─► transform (TS/JSX/CSS)
 *            ─► tree-shake unused exports ─► split chunks ─► minify ─► hash names
 *
 *  ┌──────────────┬──────────────────────────────────────────────────────────┐
 *  │ Tool         │ Role                                                     │
 *  ├──────────────┼──────────────────────────────────────────────────────────┤
 *  │ Vite         │ dev: native ESM + esbuild; build: Rollup/Rolldown        │
 *  │ webpack      │ the classic, hugely configurable bundler                 │
 *  │ Turbopack    │ Next.js's Rust bundler                                   │
 *  │ esbuild/SWC  │ super fast TS/JSX transpilers (Go / Rust)                │
 *  │ Babel        │ JS transforms + plugins (older, slower, flexible)        │
 *  │ tsc          │ TYPE CHECKING (bundlers just strip types!)               │
 *  │ ESLint/Biome │ lint; Prettier/Biome format                              │
 *  │ Vitest/Jest  │ unit tests; Playwright/Cypress for E2E                   │
 *  └──────────────┴──────────────────────────────────────────────────────────┘
 *
 *  KEY CONCEPTS:
 *   - Tree-shaking needs ESM (static import/export) + side-effect-free
 *     modules ("sideEffects": false in package.json).
 *   - Code splitting: every dynamic import() becomes its own chunk.
 *   - Content hashes (app.3f9a1c.js) → cache forever, bust on change.
 *   - Source maps map minified code back to sources for debugging.
 *   - HMR swaps changed modules without reloading the page.
 *   - Env vars are inlined at BUILD time (VITE_*, NEXT_PUBLIC_*) →
 *     never put secrets in them.
 *
 *  This lesson builds a MINI BUNDLER in ~100 lines to demystify it.
 *  Runs in Node and in the browser (no fs needed — virtual files).
 * ============================================================
 */

// ─── 1. A VIRTUAL PROJECT ────────────────────────────────────

const files = {
  "/src/main.js": `
    import { add } from "./math.js";
    import { greet } from "./utils/greet.js";
    console.log(greet("bundler"), add(2, 3));
    export const lazy = () => import("./heavy.js");
  `,
  "/src/math.js": `
    export const add = (a, b) => a + b;
    export const multiply = (a, b) => a * b;   // never imported → tree-shaken
  `,
  "/src/utils/greet.js": `
    import { capitalize } from "../math-utils/strings.js";
    export function greet(name) { return "Hello, " + capitalize(name) + "!"; }
  `,
  "/src/math-utils/strings.js": `
    export const capitalize = (s) => s[0].toUpperCase() + s.slice(1);
    export const shout = (s) => s.toUpperCase();   // unused → tree-shaken
  `,
  "/src/heavy.js": `
    export default function chart() { return "chart rendered"; }
  `,
};

// ─── 2. PARSE IMPORTS/EXPORTS (real bundlers use an AST) ─────

const resolvePath = (from, spec) => {
  const parts = from.split("/").slice(0, -1);
  for (const seg of spec.split("/")) {
    if (seg === "..") parts.pop();
    else if (seg !== ".") parts.push(seg);
  }
  return parts.join("/");
};

function parseModule(path) {
  const code = files[path];
  if (code == null) throw new Error(`Cannot resolve module ${path}`);
  const staticImports = [...code.matchAll(/import\s*\{([^}]+)\}\s*from\s*["'](.+?)["']/g)].map((m) => ({
    names: m[1].split(",").map((s) => s.trim()),
    path: resolvePath(path, m[2]),
  }));
  const dynamicImports = [...code.matchAll(/import\(\s*["'](.+?)["']\s*\)/g)].map((m) => resolvePath(path, m[1]));
  const exports = [...code.matchAll(/export\s+(?:const|function|let)\s+(\w+)/g)].map((m) => m[1]);
  if (/export\s+default/.test(code)) exports.push("default");
  return { path, code, staticImports, dynamicImports, exports };
}

// ─── 3. BUILD THE MODULE GRAPH ───────────────────────────────

function buildGraph(entry) {
  const graph = new Map();
  const queue = [entry];
  while (queue.length) {
    const path = queue.shift();
    if (graph.has(path)) continue;
    const mod = parseModule(path);
    graph.set(path, mod);
    queue.push(...mod.staticImports.map((i) => i.path), ...mod.dynamicImports);
  }
  return graph;
}
const graph = buildGraph("/src/main.js");
console.log([...graph.keys()]);
// Output: [ '/src/main.js', '/src/math.js', '/src/utils/greet.js', '/src/heavy.js', '/src/math-utils/strings.js' ]

// ─── 4. TREE-SHAKING: WHICH EXPORTS ARE USED? ────────────────

function usedExports(graph) {
  const used = new Map([...graph.keys()].map((p) => [p, new Set()]));
  for (const mod of graph.values()) {
    for (const imp of mod.staticImports) imp.names.forEach((n) => used.get(imp.path).add(n));
    for (const dyn of mod.dynamicImports) graph.get(dyn).exports.forEach((n) => used.get(dyn).add(n)); // dynamic → keep all
  }
  return used;
}
const used = usedExports(graph);
const shaken = [...graph.values()].flatMap((m) => m.exports.filter((e) => !used.get(m.path).has(e) && m.path !== "/src/main.js").map((e) => `${m.path}#${e}`));
console.log("tree-shaken:", shaken); // Output: tree-shaken: [ '/src/math.js#multiply', '/src/math-utils/strings.js#shout' ]

// ─── 5. CODE SPLITTING: STATIC vs DYNAMIC CHUNKS ─────────────

function chunk(graph, entry) {
  const reach = (start, set = new Set()) => {
    if (set.has(start)) return set;
    set.add(start);
    graph.get(start).staticImports.forEach((i) => reach(i.path, set));
    return set;
  };
  const chunks = { "main.js": [...reach(entry)] };
  for (const mod of graph.values())
    for (const dyn of mod.dynamicImports) chunks[`${dyn.split("/").pop().replace(".js", "")}.chunk.js`] = [...reach(dyn)];
  return chunks;
}
console.log(chunk(graph, "/src/main.js"));
// Output: { 'main.js': [ '/src/main.js', '/src/math.js', '/src/utils/greet.js', '/src/math-utils/strings.js' ], 'heavy.chunk.js': [ '/src/heavy.js' ] }

// ─── 6. EMIT A RUNNABLE BUNDLE (CommonJS-style runtime) ──────

function transform(mod, used) {
  let code = mod.code;
  // remove unused export declarations (naïve tree-shaking at line level)
  for (const name of mod.exports) {
    if (mod.path !== "/src/main.js" && !used.get(mod.path).has(name)) code = code.replace(new RegExp(`\\s*export const ${name} =.*`), "");
  }
  code = code
    .replace(/import\s*\{([^}]+)\}\s*from\s*["'](.+?)["'];?/g, (_, names, spec) => `const {${names}} = require("${resolvePath(mod.path, spec)}");`)
    .replace(/import\(\s*["'](.+?)["']\s*\)/g, (_, spec) => `Promise.resolve(require("${resolvePath(mod.path, spec)}"))`)
    .replace(/export\s+default\s+function\s+(\w+)/g, "exports.default = function $1")
    .replace(/export\s+const\s+(\w+)\s*=/g, "const $1 = exports.$1 =")
    .replace(/export\s+function\s+(\w+)/g, "exports.$1 = $1; function $1");
  return code;
}

function bundle(graph, entry) {
  const modules = [...graph.values()]
    .map((m) => `  ${JSON.stringify(m.path)}: function (require, exports) {${transform(m, used)}\n  }`)
    .join(",\n");
  return `(function (modules) {
  const cache = {};
  function require(path) {
    if (cache[path]) return cache[path];
    const exports = (cache[path] = {});
    modules[path](require, exports);
    return exports;
  }
  return require(${JSON.stringify(entry)});
})({
${modules}
});`;
}

const output = bundle(graph, "/src/main.js");
const mainExports = new Function(`return ${output}`)(); // Output: Hello, Bundler! 5
mainExports.lazy().then((m) => console.log(m.default())); // Output: chart rendered
console.log("bundle contains multiply?", output.includes("multiply")); // Output: bundle contains multiply? false

// ─── 7. CONTENT HASHING FOR LONG-TERM CACHING ────────────────

function hash(str) {
  let h = 0x811c9dc5; // FNV-1a
  for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 0x01000193);
  return (h >>> 0).toString(16).padStart(8, "0").slice(0, 8);
}
const fileName = `main.${hash(output)}.js`;
console.log(/^main\.[0-9a-f]{8}\.js$/.test(fileName)); // Output: true
// index.html references main.<hash>.js; serve it with Cache-Control: public, max-age=31536000, immutable

// ─── 8. MINIFICATION (whitespace/comments only — real ones rename & fold) ───

const minify = (code) => code.replace(/\/\/.*$/gm, "").replace(/\s+/g, " ").replace(/\s*([{}();,=+])\s*/g, "$1").trim();
console.log(`size: ${output.length} → ${minify(output).length} bytes`); // Output: size: 1140 → 936 bytes  (real minifiers also rename variables → far smaller)

// ─── 9. REAL CONFIGS (reference) ─────────────────────────────

/*
   // vite.config.ts
   export default defineConfig({
     plugins: [react()],
     server: { proxy: { "/api": "http://localhost:4000" } },
     build: { sourcemap: true, rollupOptions: { output: { manualChunks: { react: ["react", "react-dom"] } } } },
   });

   // package.json
   { "type": "module", "sideEffects": ["*.css"],
     "scripts": { "dev": "vite", "build": "tsc --noEmit && vite build", "lint": "eslint .", "test": "vitest" } }

   // Analyse: npx vite-bundle-visualizer  |  ANALYZE=true next build
*/
