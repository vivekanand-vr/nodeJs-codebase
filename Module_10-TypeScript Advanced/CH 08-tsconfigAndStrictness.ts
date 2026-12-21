/* ===================================================================
 * CH 08 — tsconfig.json & Strictness Flags
 * ===================================================================
 *
 * tsconfig.json tells `tsc` (and your editor) WHICH files to check and
 * HOW strictly. Most real-world type bugs are caught (or missed!) by
 * these settings, not by clever types.
 *
 * THE `strict` FAMILY (all enabled by "strict": true)
 * ┌───────────────────────────────┬──────────────────────────────────────┐
 * │ strictNullChecks              │ null/undefined are separate types    │
 * │ noImplicitAny                 │ error when a type silently becomes any│
 * │ strictFunctionTypes           │ correct (contravariant) param checks │
 * │ strictBindCallApply           │ typed bind/call/apply                │
 * │ strictPropertyInitialization  │ class props must be initialised      │
 * │ noImplicitThis                │ error on `this` of type any          │
 * │ useUnknownInCatchVariables    │ catch (e) → e: unknown               │
 * │ alwaysStrict                  │ emit "use strict"                    │
 * └───────────────────────────────┴──────────────────────────────────────┘
 *
 * EXTRA SAFETY (NOT in strict — opt in!)
 * ┌───────────────────────────────┬──────────────────────────────────────┐
 * │ noUncheckedIndexedAccess      │ arr[i] / dict[k] → T | undefined     │
 * │ exactOptionalPropertyTypes    │ `x?: string` ≠ `x: string|undefined` │
 * │ noImplicitReturns             │ every code path must return          │
 * │ noFallthroughCasesInSwitch    │ catch missing `break`                │
 * │ noUnusedLocals / Parameters   │ dead code                            │
 * │ noImplicitOverride            │ require the `override` keyword       │
 * │ noPropertyAccessFromIndexSignature │ force obj["dyn"] for dict keys  │
 * └───────────────────────────────┴──────────────────────────────────────┘
 *
 * MODULE / OUTPUT SETTINGS
 * ┌───────────────────────────────┬──────────────────────────────────────┐
 * │ target                        │ JS version to emit (ES2022)          │
 * │ lib                           │ built-in APIs available (DOM, ES2024)│
 * │ module + moduleResolution     │ "NodeNext" for Node; "Bundler" for   │
 * │                               │ Vite/Next/webpack apps               │
 * │ outDir / rootDir              │ where .js goes / source root         │
 * │ esModuleInterop               │ default-import CommonJS packages     │
 * │ skipLibCheck                  │ don't type-check node_modules .d.ts  │
 * │ isolatedModules / verbatimModuleSyntax │ safe for per-file transpilers│
 * │ paths / baseUrl               │ import aliases (@/lib/x)             │
 * │ sourceMap / declaration       │ debugging / publishing types         │
 * │ noEmit                        │ type-check only (bundler emits JS)   │
 * └───────────────────────────────┴──────────────────────────────────────┘
 *
 * IMPORTANT NOTES
 * 1. Turn on "strict" from day one — retrofitting it later is painful.
 * 2. `// @ts-expect-error` > `// @ts-ignore`: it errors when the error
 *    goes away, so suppressions don't rot.
 * 3. Node 22+/24 can run .ts directly by STRIPPING types — that needs
 *    "erasableSyntaxOnly"-style code (no enums, namespaces, parameter
 *    properties) and never type-checks: keep `tsc --noEmit` in CI.
 * =================================================================== */

// ─── 1. Recommended Node.js Backend tsconfig (reference) ──────────

/*
{
  "compilerOptions": {
    "target": "ES2022",
    "lib": ["ES2023"],
    "module": "NodeNext",
    "moduleResolution": "NodeNext",
    "rootDir": "src",
    "outDir": "dist",
    "strict": true,
    "noUncheckedIndexedAccess": true,
    "noImplicitOverride": true,
    "noFallthroughCasesInSwitch": true,
    "exactOptionalPropertyTypes": true,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "sourceMap": true,
    "verbatimModuleSyntax": true
  },
  "include": ["src"],
  "exclude": ["node_modules", "dist", "**\/*.test.ts"]
}
*/

// ─── 2. Recommended Frontend (Vite / Next.js) tsconfig (reference) ───

/*
{
  "compilerOptions": {
    "target": "ES2022",
    "lib": ["ES2023", "DOM", "DOM.Iterable"],
    "module": "ESNext",
    "moduleResolution": "Bundler",
    "jsx": "react-jsx",            // Next.js uses "preserve"
    "strict": true,
    "noUncheckedIndexedAccess": true,
    "noEmit": true,                // the bundler emits JS
    "isolatedModules": true,
    "paths": { "@/*": ["./src/*"] }
  }
}
*/

// ─── 3. strictNullChecks in Action ────────────────────────────────

function findUser(id: number): { name: string } | undefined {
  return id === 1 ? { name: "Ana" } : undefined;
}
const maybe = findUser(2);
// maybe.name;                      // ❌ 'maybe' is possibly 'undefined'
console.log(maybe?.name ?? "not found"); // Output: not found

// ─── 4. noImplicitAny ─────────────────────────────────────────────

// function total(items) { ... }    // ❌ Parameter 'items' implicitly has an 'any' type
function total(items: { price: number }[]) {
  return items.reduce((s, i) => s + i.price, 0);
}
console.log(total([{ price: 10 }, { price: 5 }])); // Output: 15

// ─── 5. useUnknownInCatchVariables ────────────────────────────────

try {
  JSON.parse("{");
} catch (e) {
  // e.message;                     // ❌ 'e' is of type 'unknown'
  const message = e instanceof Error ? e.message : String(e);
  console.log(message.length > 0); // Output: true
}

// ─── 6. strictPropertyInitialization ──────────────────────────────

class Service {
  private client!: { query(sql: string): string }; // `!` = definite assignment (set in init())
  private readonly name: string;                    // must be set in constructor
  constructor(name: string) {
    this.name = name;
  }
  init() {
    this.client = { query: (sql) => `${this.name}: ${sql}` };
    return this;
  }
  run(sql: string) {
    return this.client.query(sql);
  }
}
console.log(new Service("db").init().run("SELECT 1")); // Output: db: SELECT 1

// ─── 7. noUncheckedIndexedAccess (why you want it) ────────────────

const scores: Record<string, number> = { ana: 90 };
const list = [1, 2, 3];
// With the flag:  scores["bob"] is number | undefined → forces a check
const bob: number | undefined = scores["bob"];
const tenth: number | undefined = list[10];
console.log(bob ?? 0, tenth ?? "none"); // Output: 0 none
// Without it, TS would say `number` and `scores["bob"].toFixed()` would crash at runtime.

// ─── 8. exactOptionalPropertyTypes ────────────────────────────────

interface Prefs {
  theme?: "dark" | "light"; // with the flag: may be ABSENT, but not explicitly undefined
}
const p1: Prefs = {};
// const p2: Prefs = { theme: undefined }; // ❌ only with exactOptionalPropertyTypes
console.log("theme" in p1); // Output: false

// ─── 9. @ts-expect-error vs @ts-ignore ────────────────────────────

// @ts-expect-error — deliberately passing the wrong type to test runtime validation
const wrong: number = "not a number";
console.log(typeof wrong); // Output: string
// If someone fixes the line above, @ts-expect-error itself becomes an error → no stale suppressions.

// ─── 10. Useful CLI Commands (reference) ──────────────────────────

/*
   npx tsc --init                 # generate a commented tsconfig
   npx tsc --noEmit               # type-check only (CI)
   npx tsc --watch                # incremental re-checks
   npx tsc --showConfig           # print the RESOLVED config (with extends)
   npx tsc --listFiles            # which files are included?
   npx tsc --traceResolution      # debug "Cannot find module" errors
   npx tsc -b                     # build project references (monorepos)
   node --experimental-strip-types file.ts   # older Node; default in Node 23.6+
*/

export {};
