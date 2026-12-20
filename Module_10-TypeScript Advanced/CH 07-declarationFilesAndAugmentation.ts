/* ===================================================================
 * CH 07 — Declaration Files (.d.ts), `declare` & Module Augmentation
 * ===================================================================
 *
 * WHY DECLARATION FILES?
 *   TypeScript needs types for EVERYTHING it touches. JavaScript code
 *   (old libs, CDN globals, build-time constants) has none, so we
 *   DESCRIBE it with declarations — types without implementations.
 *
 * WHERE TYPES COME FROM
 * ┌──────────────────────────────┬──────────────────────────────────────┐
 * │ Bundled with the package     │ "types" field in its package.json    │
 * │ DefinitelyTyped              │ npm i -D @types/express              │
 * │ Your own .d.ts next to .js   │ legacy-math.js + legacy-math.d.ts    │
 * │ `declare module "x"` shim    │ quick typing for untyped packages    │
 * │ Generated from TS source     │ tsc --declaration → dist/*.d.ts      │
 * └──────────────────────────────┴──────────────────────────────────────┘
 *
 * THE `declare` KEYWORD — "this exists at runtime, trust me"
 *   declare const __APP_VERSION__: string;     // injected by the bundler
 *   declare function gtag(...args: any[]): void; // from a <script> tag
 *   declare module "untyped-lib" { ... }        // describe a whole module
 *   declare module "*.svg" { const url: string; export default url; }
 *   declare global { interface Window { ... } } // add to global scope
 *
 * MODULE AUGMENTATION & DECLARATION MERGING
 *   Interfaces with the same name MERGE. Re-opening an interface inside
 *   `declare module "pkg"` adds fields to the library's own types —
 *   e.g. adding `user` to Express's Request.
 *
 * IMPORTANT NOTES
 * 1. A file with a top-level import/export is a MODULE; without one it is
 *    a GLOBAL script — declarations inside leak into the global scope.
 * 2. `declare global` only works inside a module file.
 * 3. Keep `skipLibCheck: true` for speed, but still type your own .d.ts.
 * =================================================================== */

// ─── 1. Using a JS Library Typed by a Sibling .d.ts ───────────────

import { clamp, average, Vector, VERSION } from "./declarations-demo/legacy-math";

console.log(clamp(150, 0, 100));     // Output: 100
console.log(average([2, 4, 9]));     // Output: 5
console.log(average([]));            // Output: null
const v = new Vector(3, 4);
console.log(v.length(), VERSION);    // Output: 5 1.4.2
// clamp("150", 0, 100);             // ❌ types from the .d.ts protect callers
// v.x = 10;                         // ❌ declared readonly

// ─── 2. Ambient Declarations for Runtime-Injected Globals ─────────

// e.g. Vite `define`, webpack DefinePlugin, or a <script> tag
declare global {
  var __BUILD_TIME__: string;
  interface Array<T> {
    /** Our own polyfill — must be declared to be visible to TS */
    lastItem(): T | undefined;
  }
}

globalThis.__BUILD_TIME__ = "2025-01-01T00:00:00Z"; // normally injected by the build
Object.defineProperty(Array.prototype, "lastItem", {
  value: function <T>(this: T[]) {
    return this[this.length - 1];
  },
  configurable: true,
});
console.log(__BUILD_TIME__.slice(0, 4), [1, 2, 3].lastItem()); // Output: 2025 3

// ─── 3. Module Augmentation ───────────────────────────────────────

import { configure, getConfig } from "./declarations-demo/plugin-registry";

declare module "./declarations-demo/plugin-registry" {
  // MERGES with the original interface
  interface PluginConfigs {
    rateLimiter: { windowMs: number; max: number };
  }
}

configure("logger", { level: "info" });
configure("rateLimiter", { windowMs: 60_000, max: 100 }); // ✅ known thanks to augmentation
// configure("rateLimiter", { windowMs: "1m" });          // ❌ still type-checked
console.log(getConfig("rateLimiter")?.max); // Output: 100

// The same technique types Express request extensions:
/*
   // src/types/express.d.ts
   import "express";
   declare module "express-serve-static-core" {
     interface Request {
       user?: { id: string; role: "admin" | "member" };
       correlationId: string;
     }
   }
*/

// ─── 4. Declaration Merging Rules ─────────────────────────────────

interface Settings {
  theme: "dark" | "light";
}
interface Settings {
  fontSize: number; // merged → Settings has both
}
const s: Settings = { theme: "dark", fontSize: 14 };

// A namespace can merge with a function to add static members
function formatPrice(paise: number) {
  return `₹${(paise / 100).toFixed(2)}`;
}
namespace formatPrice {
  export const currency = "INR";
}
console.log(formatPrice(12345), formatPrice.currency, s.fontSize); // Output: ₹123.45 INR 14

// ─── 5. Shims for Untyped Packages & Asset Imports (reference) ────

/*
   // src/types/shims.d.ts   (no import/export at top → global declarations)
   declare module "legacy-color-lib" {
     export function hexToRgb(hex: string): [number, number, number];
   }
   declare module "*.svg" {
     const src: string;
     export default src;
   }
   declare module "*.module.css" {
     const classes: Readonly<Record<string, string>>;
     export default classes;
   }

   // Quick & dirty (everything becomes any): declare module "some-lib";
*/

// ─── 6. Generating .d.ts From Your Own Library (reference) ────────

/*
   tsconfig.json
   {
     "compilerOptions": {
       "declaration": true,        // emit .d.ts
       "declarationMap": true,     // "Go to definition" jumps to .ts source
       "emitDeclarationOnly": false,
       "outDir": "dist"
     }
   }
   package.json
   { "main": "dist/index.js", "types": "dist/index.d.ts",
     "exports": { ".": { "types": "./dist/index.d.ts", "default": "./dist/index.js" } } }
*/

// ─── 7. Typing JS With JSDoc (no .ts needed) ──────────────────────

/*
   // @ts-check  ← at the top of a .js file enables type checking
   /** @param {number} a @param {number} b @returns {number} *\/
   function add(a, b) { return a + b; }

   /** @typedef {{ id: string, tags?: string[] }} Post *\/
   /** @type {Post} *\/
   const post = { id: "p1" };
*/

export {};
