# Event Loopers — Interactive JavaScript & TypeScript Learning Platform

> **Name:** *Event Loopers* (it replaced the working name *JSMastery*; see [§17](#17-decisions-log)). A gamified platform that runs entirely in the browser. It lives in this repository and turns the existing `Module_*` code files into a structured course, from complete beginner to senior engineer. Each lesson has theory, runnable snippets, coding challenges, a "Guess the Output" arena, timed quizzes, and progress tracking saved in localStorage.

---

## Table of Contents

1. [Goals & Non-Goals](#1-goals--non-goals)
2. [Repository Audit — What Exists Today](#2-repository-audit--what-exists-today)
3. [Gap Analysis — What's Missing](#3-gap-analysis--whats-missing)
4. [Final Curriculum (Existing + New)](#4-final-curriculum-existing--new)
5. [Tech Stack](#5-tech-stack)
6. [Project Structure](#6-project-structure)
7. [Content Pipeline](#7-content-pipeline)
8. [In-Browser Code Execution (Sandbox)](#8-in-browser-code-execution-sandbox)
9. [Feature Specs](#9-feature-specs)
10. [Gamification System](#10-gamification-system)
11. [Progress & Local Storage](#11-progress--local-storage)
12. [Design System — Neon Yellow Dark/Light](#12-design-system--neon-yellow-darklight)
13. [Question Banks — Volume & Authoring](#13-question-banks--volume--authoring)
14. [Quality, Testing & CI](#14-quality-testing--ci)
15. [Implementation Phases & Milestones](#15-implementation-phases--milestones)
16. [Risks & Mitigations](#16-risks--mitigations)
17. [Decisions Log](#17-decisions-log)

---

## 1. Goals & Non-Goals

### Goals
- **One platform, in this repo** (`/web`), built with **Next.js (App Router) + React + TypeScript**.
- **Reuse the existing code files as the source of truth** for theory and snippets. Do not rewrite them by hand.
- **Clear module → lesson structure**, with theory, highlighted snippets, mini-checks, challenges, and a **code editor at the bottom** of every lesson.
- **Everything runs in the browser.** JS and TS execute client-side with no backend. The site is a static export.
- **Progress lives in localStorage**, with versioned schema, migrations, and export/import backup.
- **Fun, game-like UX**: XP, levels, streaks, badges, combos, timers, sounds (optional), and confetti.
- **Dark and light themes** built on a **neon-yellow** accent.
- **Guess the Output** mode with a large bank of timed questions.
- **Quiz** mode: pick a module or topic, then answer random timed questions that are scored.
- **Full coverage**: from complete beginner, to Node.js backend engineer, to senior frontend engineer, plus TypeScript.

### Non-Goals (v1)
- No user accounts, server, or database. Cloud sync can come later.
- Running a real Express or HTTP server in the browser is not required. Node-only lessons use **simulators** (see §8.5).
- No multiplayer or leaderboards in v1 (possible v2 work).

---

## 2. Repository Audit — What Exists Today

77 files and about 12.5k lines of heavily commented code. Each lesson file follows a consistent pattern: a `/* THEORY */` header block, then numbered sections with `console.log(...) // Output: ...` annotations. **There are 1,078 `// Output:` comments**, which are a goldmine for auto-seeding "Guess the Output" questions.

| Folder | Files | Topics covered |
|---|---|---|
| `Module_01-JavaScript Basics` | 9 | types, typeof, console API, variables (var/let/const), operators, conditionals, operator types (unary/delete/void/precedence), loops, functions (declarations, arrows, defaults, rest, `arguments`, IIFE, callbacks, HOF, closures preview, recursion) |
| `Module_02-JavaScript Intermediate` | 15 | coercion (basics, ToNumber, ToString, ToPrimitive, ToBoolean), equality (`==`/`===`/`Object.is`), NaN, boxing, global/function/block/variable/lexical scope, undefined vs undeclared, hoisting & TDZ |
| `Module_03-JavaScript Advance` | 14 | function expressions/declarations, HOFs (currying, compose, memoize, once), array methods, closures, callbacks, timers, inversion of control, promises, promise internals (event loop/microtasks), callback→promise, iterators, generators, async/await |
| `Module_04-HTTP Servers` | 3 projects | plain `http` REST API, basic Express, production Express + TS template (Winston, Zod, correlation IDs, error middleware, versioned routers, graceful shutdown) |
| `Module_05-TypeScript Basics` | 6 | types (any/unknown/literal/assertions/`as const`), unions & discriminated unions, arrays & tuples, interfaces, functions (overloads, generics, `this` param), enums |
| `Module_06-TypeScript Intermediate` | 6 | narrowing, never/unknown, union vs intersection, types vs interfaces, classes (modifiers, abstract, generics, mixins), objects (index signatures, utility types, builder) |
| `JavaScript Code Snippets` | 5 | interview-style gotchas: closures/scope, prototypes & objects, async & promises, call/apply/bind/currying/debounce/trampolines, data structures (Map/Set/Proxy/Symbol/WeakMap/event loop/GC) |

### Content issues found during audit (✅ fixed in Phase 0)
- `Module_03/CH 04-arrayFunctionExpressions.js` §9 is titled **"Array.prototype.callee"**, which does not exist. It should be about **`arguments.callee`** or be removed.
- `Module_02/CH 03-coercionToString.js` repeats its numbering (`// 2.` … `// 8.`) after the main sections. This looks like leftover duplicate content, and `CH 05-coercionToBoolean.js` has the same issue.
- `Module_03/CH 07-timingFunctions.js` has two `7.` sections.
- `Module_03/CH 04` has two `reduce()` sections (§4 and §16).
- Folder `01-Plane Rest API` should be renamed **`01-Plain REST API`** (the README already uses the correct spelling).
- **Three different section-divider styles** are in use:
  1. `// ─── N. TITLE ───`
  2. `// N. Title`
  3. `/* ... */` blocks (`CH 05-closures`, `CH 08`, `CH 09`, `CH 10`, `CH 14` in Module_03)

  `Module_06 CH 05/06` also skip the `1.` marker. Either normalize the files or make the extractor tolerant of all three. **Recommendation: normalize to style 1**, which is a one-time mechanical change.
- *(found while fixing)* `JavaScript Code Snippets/02` declared `obj` twice, so the file threw a `SyntaxError` and never ran.

**Phase 0 outcome:**
- `callee` section removed.
- Duplicate tails removed. The one unique idea (`||`/`&&` return operands) moved into `M02/CH05 §6`.
- `M03/CH07` duplicate removed and its execution-order example moved into §8.
- The two `reduce()` sections merged.
- Folder renamed to `01-Plain REST API`.
- `obj` renamed in the snippet file.
- **All 135 lesson files use `// ─── N. Title ───` with sequential numbering.** Headings may be indented when a section lives inside an `async function main()`, so the extractor should allow leading whitespace.

---

## 3. Gap Analysis — What's Missing

The current files are strong on **coercion, scope, functions, and async basics**. To span the whole path from beginner to Node backend engineer and senior frontend engineer, the topics below are missing or only appear as small snippets. Items marked 🧩 appear only in `JavaScript Code Snippets` and need a full lesson.

### 3.1 JavaScript Fundamentals — missing
- **Strings in depth**: methods (`slice`/`substring`/`at`/`padStart`/`replaceAll`/`split`), immutability, Unicode and `length` pitfalls, tagged templates
- **Numbers & Math**: IEEE-754 (`0.1 + 0.2`), `Number.EPSILON`, `toFixed`, `Number.isInteger`, `MAX_SAFE_INTEGER`, **BigInt**, `Math` API, `Intl.NumberFormat`
- **Arrays basics**: creation, `push`/`pop`/`shift`/`unshift`/`splice`/`slice`, mutating vs non-mutating, holes, `length` tricks
- **Objects basics**: literals, shorthand, computed keys, dot vs bracket, `delete`, property order, `Object.keys/values/entries/fromEntries`
- **Destructuring & spread/rest** (dedicated lesson): nested destructuring, defaults, renaming, swapping
- **Error handling**: `try/catch/finally`, `throw`, built-in error types, custom `Error` subclasses, `cause`, `finally` return gotchas
- **Dates & Intl**: `Date` pitfalls (0-based months, time zones), `Intl.DateTimeFormat`, a note on `Temporal`
- **JSON**: `stringify` (replacer, space, `toJSON`, dropped values), `parse` with reviver, circular refs 🧩
- **Regular expressions**: syntax, flags (`g`, `i`, `m`, `s`, `u`, `y`, `d`), groups and named groups, `matchAll`, lookarounds
- **Strict mode, ASI & semicolons**, comments, `"use strict"` effects

### 3.2 JavaScript Intermediate — missing
- **The `this` keyword** (dedicated lesson): the 4 binding rules plus arrows, method extraction, `this` in callbacks/classes/event handlers 🧩
- **`call` / `apply` / `bind`** plus polyfill implementations 🧩
- **Prototypes & inheritance**: `[[Prototype]]`, `__proto__` vs `prototype`, `Object.create`, constructor functions, `new` internals, `instanceof` internals 🧩
- **ES6 classes in JS**: fields, **private `#fields`**, static blocks, getters/setters, `super`, classes as sugar over prototypes
- **Property descriptors**: `defineProperty`, writable/enumerable/configurable, `freeze`/`seal`/`preventExtensions` 🧩
- **Copying**: shallow vs deep, `structuredClone`, and its limits 🧩
- **Map / Set / WeakMap / WeakSet** (dedicated lesson) 🧩
- **Symbols & well-known symbols**: `Symbol.iterator`, `toPrimitive`, `toStringTag`, `asyncIterator` 🧩
- **Modules**: ES Modules vs CommonJS, named/default exports, live bindings, circular imports, dynamic `import()`, top-level await, `import.meta`

### 3.3 JavaScript Advanced — missing
- **Event loop deep dive**: browser (tasks, microtasks, rendering, `requestAnimationFrame`) vs **Node phases** (timers → pending → poll → check → close), `process.nextTick` vs microtasks, `setImmediate` 🧩
- **Promise combinators**: `all`, `allSettled`, `race`, `any`, `AggregateError`, `Promise.withResolvers` 🧩
- **Async patterns**: sequential vs parallel, concurrency limiting (p-limit style), retry with backoff, timeouts, **`AbortController`** cancellation 🧩
- **Async iteration**: `for await...of`, async generators, streaming consumers
- **Proxy & Reflect** (dedicated lesson) 🧩
- **Memory management**: GC (mark-and-sweep), leaks (closures, timers, detached DOM, listeners), `WeakRef`, `FinalizationRegistry` 🧩
- **Functional programming**: purity, immutability, compose/pipe, partial application, point-free style 🧩
- **Debounce & throttle** (full lesson) 🧩
- **Design patterns in JS**: module, singleton, factory, observer/pub-sub, strategy, decorator, middleware chain, dependency injection
- **Polyfills / implement-from-scratch** (interview staples): `map`/`filter`/`reduce`, `bind`, `Promise`, `Promise.all`, `debounce`, `deepClone`, `deepEqual`, `EventEmitter`, `flat`, `curry`
- **Modern JS (ES2020→ES2025)**: `?.`/`??` (exists), `at()`, `Object.groupBy`/`Map.groupBy`, `toSorted`/`toReversed`/`toSpliced`/`with`, `findLast`, `Array.fromAsync`, Set methods (`union`/`intersection`/…), iterator helpers, `hasOwn`, logical assignment (`??=`, `||=`, `&&=`), numeric separators. Also note newer proposals such as `using`/explicit resource management and `Temporal`, with a browser-support check.

### 3.4 Node.js Backend Engineering — missing (only HTTP servers exist)
- Node architecture: V8 + **libuv**, thread pool, non-blocking I/O, when Node blocks
- Module systems in Node: `require` resolution and cache, `package.json` `"type"`/`"exports"`, ESM interop
- Core modules: **`events` (EventEmitter)**, **`fs`** (sync/callback/promises), **`path`**, `os`, `url`, **`Buffer`**, **Streams** (readable/writable/transform/pipeline/backpressure), `process` (env, argv, exit codes, signals), `crypto`, `util.promisify`
- Concurrency: `worker_threads`, `child_process`, `cluster`
- **HTTP fundamentals**: methods, status codes, headers, idempotency, REST design, versioning, pagination, CORS
- **Express deep dive** (expand from the existing template): middleware pipeline, routers, error middleware, async errors, validation with Zod, logging, config/env, correlation IDs, graceful shutdown
- **AuthN/AuthZ**: sessions vs JWT, password hashing (bcrypt/argon2), refresh tokens, RBAC
- **Data layer**: SQL vs NoSQL basics, ORMs/query builders (Prisma), transactions, N+1, indexing basics
- **Caching & queues**: Redis patterns, cache invalidation, background jobs
- **Testing**: unit (Vitest/Jest), integration (supertest), mocking, test pyramid
- **Security**: OWASP Top 10, injection, rate limiting, helmet, secrets management, dependency audit
- **Production**: error classes (operational vs programmer), observability, health checks, Docker basics, scaling (horizontal, statelessness)
- npm: semver, lockfiles, scripts, `npx`, monorepos (overview)

### 3.5 Frontend / Senior Frontend Engineering — missing entirely
- **DOM**: selection, traversal, creation, `textContent` vs `innerHTML` (XSS), attributes/dataset
- **Events**: bubbling, capturing, **delegation**, `preventDefault` vs `stopPropagation`, passive listeners, custom events
- **Browser APIs**: `fetch`, Storage (local/session/IndexedDB), `IntersectionObserver`, `ResizeObserver`, `MutationObserver`, History API, Clipboard, Web Workers
- **Rendering pipeline**: parse → style → layout → paint → composite, reflow vs repaint, layout thrashing, `requestAnimationFrame`
- **Web performance**: Core Web Vitals (LCP, INP, CLS), code splitting, lazy loading, memoization, virtualization
- **Browser security**: XSS, CSRF, CSP, CORS from the browser side, cookies (`SameSite`, `HttpOnly`)
- **JS for React engineers**: referential equality, immutability, **stale closures** in hooks, batching, why `key` matters, event-loop timing of state updates
- **Accessibility essentials**: semantics, focus management, ARIA basics
- **Tooling**: bundlers (what Vite/webpack do), tree shaking, source maps, transpilation, polyfills
- Service Workers / PWA (overview)

### 3.6 TypeScript — missing
- **Generics deep dive**: constraints, defaults, generic inference, `keyof` constraints
- **Type operators**: `keyof`, `typeof` (type position), indexed access `T[K]`
- **Conditional types & `infer`**
- **Mapped types**: modifiers (`-readonly`, `?`), **key remapping with `as`**
- **Template literal types**
- **Full utility types**: `ReturnType`, `Parameters`, `Awaited`, `NonNullable`, `Extract`, `Exclude`, `InstanceType`, `ConstructorParameters`, `NoInfer`
- **`satisfies` operator**, assertion functions (`asserts x is T`), `const` type parameters
- **Advanced patterns**: branded/nominal types, exhaustive checks, builder typing, type-safe event emitters
- **Declaration files** (`.d.ts`), module augmentation, `declare global`, typing third-party JS
- **tsconfig**: `strict` family, `noUncheckedIndexedAccess`, `moduleResolution`, `target`/`lib`
- **Decorators** (TS 5 standard decorators)
- **TS + Node/Express**: typing `req`/`res`, Zod `z.infer` (ties to Module_04 template)
- **TS + React**: typing props, children, events, generic components, hooks
- **Type challenges** (type-level puzzles: implement `MyPick`, `DeepReadonly`, `TupleToUnion`, …)

---

## 4. Final Curriculum (Existing + New)

The course is organised into **Tracks → Modules → Lessons**. 📄 marks lessons generated from existing repo files. 🆕 marks new lessons to author. Each module ends with a **🏆 Boss Challenge**, a larger coding task that unlocks the module badge.

### Track 1 — JavaScript Foundations *(Beginner)*
| # | Module | Lessons |
|---|---|---|
| 1.1 | **Getting Started** | 🆕 What is JS (engines, browser vs Node), 🆕 Running JS & strict mode/ASI, 📄 console API (`M01/CH03`) |
| 1.2 | **Values & Types** | 📄 types (`M01/CH01`), 📄 typeof (`M01/CH02`), 🆕 Numbers & Math & BigInt, 🆕 Strings in depth |
| 1.3 | **Variables & Operators** | 📄 variables (`M01/CH04`), 📄 operators (`M01/CH05`), 📄 operator types (`M01/CH07`) |
| 1.4 | **Control Flow** | 📄 conditionals (`M01/CH06`), 📄 loops (`M01/CH08`) |
| 1.5 | **Functions I** | 📄 functions (`M01/CH09`) |
| 1.6 | **Data Structures I** | 🆕 Arrays basics, 🆕 Objects basics, 🆕 Destructuring & spread/rest |
| 1.7 | **Errors, JSON, Dates, Regex** | 🆕 Error handling, 🆕 JSON, 🆕 Dates & Intl, 🆕 Regular expressions |

### Track 2 — JavaScript Under the Hood *(Intermediate)*
| # | Module | Lessons |
|---|---|---|
| 2.1 | **Type Coercion** | 📄 `M02/CH01–05` (basics, ToNumber, ToString, ToPrimitive, ToBoolean) |
| 2.2 | **Equality** | 📄 equality (`M02/CH06`), 📄 NaN (`M02/CH07`), 📄 boxing (`M02/CH08`) |
| 2.3 | **Scope** | 📄 `M02/CH09–13` (global, function, block, variable, lexical) |
| 2.4 | **Hoisting & TDZ** | 📄 undefined vs undeclared (`M02/CH14`), 📄 hoisting (`M02/CH15`) |
| 2.5 | **`this` & Context** | 🆕 The 4 binding rules, 🆕 call/apply/bind (+ 📄 `Snippets/04` §1, §4) |
| 2.6 | **Objects & Prototypes** | 🆕 Prototype chain (+ 📄 `Snippets/02`), 🆕 Constructor functions & `new`, 🆕 ES6 classes & `#private`, 🆕 Property descriptors & freeze/seal |
| 2.7 | **Collections & Symbols** | 🆕 Map/Set/WeakMap/WeakSet (+ 📄 `Snippets/05` §3, §4, §8), 🆕 Symbols, 🆕 Shallow vs deep copy |
| 2.8 | **Modules** | 🆕 ESM vs CommonJS, 🆕 dynamic import & top-level await |

### Track 3 — Advanced JavaScript *(Advanced)*
| # | Module | Lessons |
|---|---|---|
| 3.1 | **Functions II** | 📄 function expressions (`M03/CH01`), 📄 declarations (`M03/CH02`), 📄 HOFs (`M03/CH03`), 📄 closures (`M03/CH05` + `Snippets/01`) |
| 3.2 | **Array Mastery** | 📄 array methods (`M03/CH04`), 🆕 Modern array methods (ES2022–25) |
| 3.3 | **Async I — Callbacks** | 📄 callbacks (`M03/CH06`), 📄 timers (`M03/CH07`), 📄 inversion of control (`M03/CH08`) |
| 3.4 | **Async II — Promises** | 📄 promises (`M03/CH09`), 📄 promise internals (`M03/CH10`), 📄 callback→promise (`M03/CH11`), 🆕 Promise combinators |
| 3.5 | **Async III — async/await & Event Loop** | 📄 async/await (`M03/CH14`), 🆕 Event loop deep dive (+ 📄 `Snippets/03`, `Snippets/05` §9), 🆕 Async patterns (concurrency, retry, AbortController) |
| 3.6 | **Iteration Protocols** | 📄 iterators (`M03/CH12`), 📄 generators (`M03/CH13`), 🆕 Async iterators & generators |
| 3.7 | **Metaprogramming** | 🆕 Proxy & Reflect, 🆕 Well-known symbols in practice |
| 3.8 | **Functional & Patterns** | 🆕 FP essentials (+ 📄 `Snippets/04` §2, §6, §8), 🆕 Debounce & throttle, 🆕 Design patterns |
| 3.9 | **Memory & Performance** | 🆕 GC & memory leaks (+ 📄 `Snippets/05` §10), 🆕 WeakRef/FinalizationRegistry |
| 3.10 | **Implement From Scratch** | 🆕 Polyfills lab: `map`, `reduce`, `bind`, `Promise`, `Promise.all`, `deepClone`, `EventEmitter`, `curry`, `flat` |

### Track 4 — TypeScript
| # | Module | Lessons |
|---|---|---|
| 4.1 | **TS Basics** | 📄 `M05/CH01–06` (types, unions, arrays, interfaces, functions, enums) |
| 4.2 | **TS Intermediate** | 📄 `M06/CH01–06` (narrowing, never/unknown, union vs intersection, type vs interface, classes, objects) |
| 4.3 | **TS Advanced Types** | 🆕 Generics deep dive, 🆕 keyof/typeof/indexed access, 🆕 Conditional types & infer, 🆕 Mapped & template literal types, 🆕 Utility types complete |
| 4.4 | **TS in Practice** | 🆕 `satisfies`, assertion functions, branded types, 🆕 `.d.ts` & module augmentation, 🆕 tsconfig & strictness, 🆕 Decorators |
| 4.5 | **Type Challenges Arena** | 🆕 Type-level puzzles graded by the TS compiler |

### Track 5 — Node.js Backend Engineer
| # | Module | Lessons |
|---|---|---|
| 5.1 | **Node Runtime** | 🆕 Architecture (V8, libuv, thread pool), 🆕 Node event loop phases, 🆕 Modules in Node & npm/semver |
| 5.2 | **Core Modules** | 🆕 EventEmitter, 🆕 fs & path, 🆕 Buffer, 🆕 Streams & backpressure, 🆕 process & signals |
| 5.3 | **HTTP & REST** | 🆕 HTTP fundamentals, 📄 plain REST API (`M04/01`), 📄 Express server (`M04/02`) |
| 5.4 | **Production Express + TS** | 📄 Template walkthrough (`M04/03`: config, logger, correlation middleware, error middleware, Zod validators, routers, graceful shutdown) |
| 5.5 | **Auth & Security** | 🆕 Sessions vs JWT, 🆕 Hashing, 🆕 OWASP for Node, rate limiting, CORS |
| 5.6 | **Data & Caching** | 🆕 SQL vs NoSQL, ORMs, transactions, 🆕 Redis caching & queues |
| 5.7 | **Testing & Ops** | 🆕 Testing APIs, 🆕 Concurrency (worker_threads/cluster), 🆕 Observability & Docker basics |

### Track 6 — Senior Frontend Engineer
| # | Module | Lessons |
|---|---|---|
| 6.1 | **DOM & Events** | 🆕 DOM manipulation, 🆕 Event propagation & delegation, 🆕 Custom events |
| 6.2 | **Browser APIs** | 🆕 fetch & AbortController, 🆕 Storage & IndexedDB, 🆕 Observers, 🆕 Web Workers |
| 6.3 | **Rendering & Performance** | 🆕 Rendering pipeline, 🆕 rAF & layout thrashing, 🆕 Core Web Vitals |
| 6.4 | **Browser Security** | 🆕 XSS/CSRF/CSP, 🆕 Cookies & CORS |
| 6.5 | **JS for React Engineers** | 🆕 Referential equality & immutability, 🆕 Stale closures, 🆕 TS with React |
| 6.6 | **Tooling & A11y** | 🆕 Bundlers/transpilers/tree-shaking, 🆕 Accessibility essentials |

**Totals:** about 60 lessons generated from existing files plus about 75 new lessons, giving **about 135 lessons in 41 modules**.

### 4.1 Where the 🆕 lessons live (code files already added)

The 🆕 lessons are written as **code files in the repo's house style**: a `/* THEORY … KEY POINTS */` header, `// ─── N. TITLE ───` sections, and `// Output:` comments. The extractor treats them exactly like `Module_01–06`, and the repo stays useful without the platform.

| Folder | Feeds track/modules | Files |
|---|---|---|
| `Module_07-JavaScript Essentials` | 1.1, 1.2, 1.6, 1.7 | CH 01–11: what is JS, strict mode & ASI, numbers & Math, strings, arrays, objects, destructuring/spread/rest, error handling, JSON, dates & Intl, regex |
| `Module_08-JavaScript Objects and Prototypes` | 2.5–2.8 | CH 01–11: `this`, call/apply/bind, prototype chain, constructors & `new`, classes, property descriptors, Map/Set/Weak*, Symbols, shallow vs deep copy, ESM vs CJS (`.mjs`), dynamic import & TLA (`.mjs`) + `modules-demo/` |
| `Module_09-JavaScript Advanced Patterns` | 3.2, 3.4–3.10 | CH 01–13: modern features (ES2022–25), promise combinators, event loop deep dive, async patterns, async iterators, Proxy/Reflect, well-known symbols, FP, debounce/throttle, design patterns, memory leaks, WeakRef/FinalizationRegistry, polyfills lab |
| `Module_10-TypeScript Advanced` | 4.3–4.5 | CH 01–11 (`.ts`): generics, keyof/typeof/indexed, conditional & infer, mapped & template literal, utility types, satisfies/assertions/brands, `.d.ts` & augmentation, tsconfig, decorators, type challenges, TS with Node/Express + `declarations-demo/` |
| `Module_11-Node.js Backend` | 5.1, 5.2, 5.5–5.7 | CH 01–17: architecture, event loop phases, modules & npm, EventEmitter, fs/path, Buffer, streams, process & signals, HTTP, sessions/JWT, password hashing, OWASP, databases (`node:sqlite`), caching & queues, API testing (`.test.js`, `node --test`), workers & cluster, observability |
| `Module_12-Frontend Engineering` | 6.1–6.6 | CH 01–17: DOM, events & delegation, custom events, fetch & AbortController, storage & IndexedDB, observers, web workers, rendering pipeline, rAF & layout thrashing, Core Web Vitals, XSS/CSRF/CSP, cookies & CORS, immutability, stale closures & hooks model, TS with React (`.tsx`), bundlers (mini bundler), accessibility + `playground.html` |

**Extractor notes for these folders:**
- Accept `.js`, `.mjs`, `.ts`, `.tsx`, and `.test.js` sources. Ignore `*-demo/` folders as lessons, but bundle them as **read-only virtual files** for the lessons that import them.
- Frontend lessons expect a `#app` root element. They run in the **DOM iframe sandbox** (§8), and `playground.html` is a zero-build preview (`npx serve "Module_12-Frontend Engineering"`).
- Node-only lessons (`Module_11`, Module_08 CH 10–11, Module_10 CH 11) are marked `runtime: 'node-shim'`, or "read + walkthrough" where they need real sockets, fs, or sqlite.
- `// Output:` lines tagged `(browser)`, `(async)`, or `…` are **non-deterministic**. Exclude them from auto-generated Guess-the-Output questions.

---

## 5. Tech Stack

| Concern | Choice | Why |
|---|---|---|
| Framework | **Next.js 16 (App Router)** with `output: 'export'`. `cacheComponents`/`partialPrefetching` are **off** because static export doesn't support them. | Static site with no server. Deploys to GitHub Pages, Vercel, or Netlify. File-based routing. |
| Language | **TypeScript (strict)** | |
| Styling | **Tailwind CSS v4** + CSS variables for theme tokens | Fast theming with a dark/light token swap |
| UI primitives | **Radix UI** (dialogs, tabs, tooltips, dropdowns) | Accessible by default |
| Animations | **Framer Motion** (`motion`) + `canvas-confetti` | Game feel: XP pop, combo shake, level-up |
| Theme switching | Inline pre-paint script + `useSyncExternalStore` toggle (no `next-themes`) | The pattern from the Next 16 docs (`guides/preventing-flash-before-hydration`). It needs no dependency and leaves no flash. Implemented in Phase 0. |
| State | **Zustand** + `persist` middleware (localStorage) | Tiny, supports migrations, no boilerplate |
| Code editor | **Monaco Editor** (`@monaco-editor/react`), lazy-loaded | Real TS IntelliSense and **type diagnostics in the browser**, which TS challenges need |
| Syntax highlighting (read-only) | **Shiki** (at build time) | Zero-JS highlighted snippets with a custom neon theme |
| Content | **MDX** (`@next/mdx` or `next-mdx-remote`) + JSON/TS question banks | Rich theory with custom components (Callout, Diagram, Quiz) |
| TS → JS in browser | `typescript` (`transpileModule`) inside a worker, or Monaco's TS worker | No server needed |
| Diagrams | Mermaid (lazy) or hand-made SVG components | Event loop and prototype chain visuals |
| Sound (optional, off by default) | `howler` or plain `Audio` | Correct/wrong/level-up blips |
| Unit tests | **Vitest 5** + Testing Library (jsdom) | Configured in Phase 0 |
| E2E tests | **Playwright** | |
| Lint/format | ESLint + Prettier | |

---

## 6. Project Structure

The platform is a self-contained app in `/web`. (`/web` is used rather than `/app` so it isn't confused with Next.js's own `app/` router folder.) The existing `Module_*` folders stay untouched as the **source of truth** for the code-file content.

```
nodeJs-codebase/
├── Module_01 … Module_06/            # existing (source for 📄 lessons)
├── Module_07 … Module_12/            # NEW code-file lessons (source for 🆕 lessons, see §4.1)
├── JavaScript Code Snippets/         # existing
├── PLATFORM_PLAN.md                  # this file
└── web/
    ├── package.json
    ├── next.config.ts                # output: 'export', basePath for GH Pages
    ├── content/
    │   ├── curriculum.ts             # tracks → modules → lessons (order, ids, source paths, prereqs)
    │   ├── lessons/                  # authored MDX (🆕 lessons + enrichments for 📄 lessons)
    │   │   └── <track>/<module>/<lesson>.mdx
    │   ├── challenges/               # per-lesson coding challenges (TS files, typed)
    │   │   └── <lesson-id>.ts
    │   ├── questions/
    │   │   ├── guess-output/<topic>.json
    │   │   └── quiz/<topic>.json
    │   └── generated/                # ⚙️ build output of extract script (git-ignored)
    ├── scripts/
    │   ├── extract-lessons.ts        # parse Module_* files → generated/*.json
    │   ├── seed-guess-output.ts      # mine `// Output:` comments → draft questions
    │   ├── verify-questions.ts       # execute every question, assert answer is correct
    │   └── validate-content.ts       # schema validation (zod), id uniqueness, coverage report
    ├── public/sounds/, public/og/
    └── src/
        ├── app/
        │   ├── layout.tsx                    # theme provider, nav, XP bar
        │   ├── page.tsx                      # Dashboard (continue learning, streak, stats)
        │   ├── learn/page.tsx                # Course map (tracks/modules, lock states)
        │   ├── learn/[moduleId]/page.tsx     # Module overview
        │   ├── learn/[moduleId]/[lessonId]/page.tsx  # Lesson view
        │   ├── guess/page.tsx                # Guess-the-Output lobby
        │   ├── guess/play/page.tsx
        │   ├── quiz/page.tsx                 # Quiz lobby (choose module/topic/mode)
        │   ├── quiz/play/page.tsx
        │   ├── quiz/results/page.tsx
        │   ├── playground/page.tsx           # free JS/TS scratchpad
        │   ├── review/page.tsx               # spaced-repetition "mistakes" deck
        │   └── profile/page.tsx              # stats, badges, heatmap, export/import/reset
        ├── components/
        │   ├── lesson/   (TheorySection, SnippetCard, KeyTakeaways, MiniCheck, ChallengeCard)
        │   ├── editor/   (CodeEditor, ConsolePanel, TestResults, EditorDock)
        │   ├── game/     (Timer, ScoreBoard, ComboMeter, XPToast, LevelUpModal, Confetti)
        │   ├── quiz/     (QuestionCard, OptionButton, OrderingQuestion, ResultsSummary)
        │   ├── layout/   (Navbar, Sidebar, ThemeToggle, ProgressRing, CommandPalette)
        │   └── mdx/      (Callout, Diagram, Compare, EventLoopVisualizer, Tabs)
        ├── lib/
        │   ├── sandbox/  (runner.ts, js.worker.ts, dom-iframe.html, ts-compile.ts,
        │   │              format-value.ts, node-shims/, test-harness.ts)
        │   ├── store/    (progress.ts, settings.ts, quiz.ts, migrations.ts)
        │   ├── game/     (xp.ts, levels.ts, achievements.ts, scoring.ts, streak.ts, srs.ts)
        │   ├── content/  (loaders, schemas.ts with zod)
        │   └── utils/    (seeded-random.ts, shuffle.ts, dates.ts)
        └── styles/globals.css         # theme tokens
```

---

## 7. Content Pipeline

### 7.1 Extraction from existing files (`scripts/extract-lessons.ts`)
The script runs at `predev`/`prebuild`. For each source file listed in `curriculum.ts`, it does the following:

1. **Header block** (first `/* … */`) becomes **Theory** markdown:
   - It strips ` * ` prefixes.
   - Lines in ALL CAPS ending with `:` (e.g. `THEORY:`, `KEY POINTS:`, `IMPORTANT NOTES`) become `###` headings.
   - Box-drawing tables (`┌─┬─┐`) and ASCII diagrams are kept verbatim inside ```` ```text ```` blocks. Box tables that are plain tables may optionally be converted to real markdown tables.
   - `-`, `->`, and `1.` lists are kept as markdown lists.
2. **Sections** are split on any of the three divider styles (see §2). Each section becomes `{ index, title, code, outputs[] }`.
3. **`// Output: X` comments** are captured as `expectedOutputs` per line. They are used to:
   - show "expected output" badges next to snippets,
   - seed draft Guess-the-Output questions (`scripts/seed-guess-output.ts`).
4. **Runtime detection**: the script flags snippets that use `process.`, `require(`, `setImmediate`, `__dirname`, `module.exports`, or DOM APIs, so the UI picks the right sandbox (worker/node-shim/iframe) or shows "Node-only — view mode".
5. Output goes to `content/generated/<lessonId>.json`.

### 7.2 Enrichment overlay (`content/lessons/**.mdx`)
Every 📄 lesson can have an optional MDX overlay. The overlay merges by lesson id and adds:
- an intro hook, learning objectives, and "Why this matters" (backend vs frontend angle),
- diagrams and interactive components (`<EventLoopVisualizer/>`, `<PrototypeChain/>`),
- **Key takeaways**, **Common mistakes**, and **Interview questions**,
- a mini-check (2–4 quick MCQs) and links to related lessons.

🆕 lessons are written fully in MDX using the same frontmatter schema, with embedded ` ```js runnable ` code blocks.

### 7.3 Lesson frontmatter schema
```yaml
id: js-closures
title: Closures
track: advanced-js
module: functions-ii
order: 4
level: intermediate          # beginner | intermediate | advanced | senior
estMinutes: 20
source: "Module_03-JavaScript Advance/CH 05-closures.js"   # optional
prereqs: [js-lexical-scope, js-functions-basics]
tags: [closures, scope, interview]
audience: [backend, frontend]
```

### 7.4 Challenge schema (`content/challenges/<lessonId>.ts`)
```ts
export const challenges: Challenge[] = [{
  id: 'closures-counter',
  title: 'Build a private counter',
  difficulty: 'easy',            // easy | medium | hard | boss
  language: 'js',                // js | ts
  prompt: 'Write `createCounter()` returning { inc, dec, value } ...',  // markdown
  starterCode: 'function createCounter() {\n  // your code\n}\n',
  tests: [                        // run in sandbox after user code
    { name: 'starts at 0', code: 'assert.equal(createCounter().value(), 0)' },
    { name: 'inc works',   code: 'const c=createCounter(); c.inc(); c.inc(); assert.equal(c.value(), 2)' },
    { name: 'state is private', code: 'assert.equal(createCounter().count, undefined)', hidden: true },
  ],
  // alternatives to tests:
  expectedConsole?: string[],     // "make the program print exactly this"
  mustCompile?: boolean,          // TS: zero type errors required
  mustNotCompile?: string,        // TS: expect specific error code (e.g. 2322)
  hints: ['Use a variable in the outer function scope', '...'],
  solution: '...',               // unlocks after 3 failed attempts or on demand (no XP bonus)
  xp: 50,
}];
```
**Target: 3–5 challenges per lesson plus 1 boss challenge per module, about 550 challenges in total.**

---

## 8. In-Browser Code Execution (Sandbox)

### 8.1 Execution modes
| Mode | Used for | Mechanism |
|---|---|---|
| **Worker** (default) | Pure JS/TS logic, async, timers, promises | Dedicated **Web Worker** created per run from a Blob URL |
| **DOM iframe** | Track 6 DOM/events lessons | `<iframe sandbox="allow-scripts">` (**no** `allow-same-origin`, so it cannot read the app's localStorage). Talks to the app via `postMessage`. Has an HTML/CSS pane. |
| **Node-shim worker** | Track 5 Node-core lessons | Worker preloaded with browser shims: `events`, `path` (`path-browserify`), `buffer`, `util`, a **virtual in-memory `fs`**, `process` (`nextTick`, `env`, `argv`, `hrtime`), `setImmediate`, and a `require()` that resolves these |
| **Simulator** | HTTP/Express lessons | Mock `http`/mini-Express (`req`/`res` objects, middleware chain runner) with a "Send request" panel (method, path, body) and a response viewer |

### 8.2 Runner flow
```
Editor code ──► (TS? transpile via typescript.transpileModule) ──► wrap with harness
   ──► postMessage to fresh Worker ──► console/log/error events stream back
   ──► test results (pass/fail + diff) ──► UI ConsolePanel / TestResults
```
- **Console capture**: override `console.log/info/warn/error/table/group/time/count/assert/dir`. Serialize values with a custom **inspector** (`format-value.ts`) that mimics Node's `util.inspect`: `[ 1, 2, 3 ]`, `{ a: 1 }`, `[Function: foo]`, `Symbol(x)`, `-0`, `Map(1) {...}`, circular → `[Circular *1]`. This is needed so Guess-the-Output answers match Node formatting.
- **Infinite-loop protection**: the main thread kills the worker after a hard timeout (default 3 s, configurable). A loop-guard Babel/acorn transform is optional for nicer error messages.
- **Async completion**: the run is "done" when there are no pending timers or microtasks, tracked by wrapping `setTimeout`/`setInterval`/`Promise`, or when the timeout is hit.
- **Errors**: show the stack with line numbers mapped back to editor lines (offset by the harness preamble). Monaco markers highlight the failing line.
- **Test harness**: a minimal `assert` (`equal`, `deepEqual`, `throws`, `rejects`, `match`) plus `expectConsole([...])`. Each test runs in isolation; hidden tests show only pass/fail.

### 8.3 TypeScript support
- Monaco's built-in TS language service provides **live type errors and IntelliSense**. The compiler options are set to `strict: true` and `target: ES2022`.
- **TS challenge grading**: get semantic diagnostics from Monaco's TS worker (`getSemanticDiagnostics`), check `mustCompile` / `mustNotCompile` against error codes, then transpile and run the tests.
- Type Challenges Arena (4.5) is graded **purely by the type checker** using `Expect<Equal<A, B>>` style test types.

### 8.4 Snippet "Run" buttons
Every snippet card in a lesson has **▶ Run** (executes inline and shows output under the card) and **✎ Open in editor** (loads into the bottom dock editor). Expected outputs taken from the `// Output:` comments are shown as ghost text. After running, the actual output is diffed against them.

### 8.5 Node-only content
Snippets that cannot run faithfully in a browser are handled in one of these ways:
- `process.nextTick` vs `setImmediate` ordering: emulated in the node-shim, with a **visual event-loop phase simulator** for teaching.
- `fs`/`http`: the virtual fs plus the HTTP simulator.
- Anything else is shown as **view mode** with a recorded output panel ("Output captured from Node v22") and a "Run locally" copy command.

---

## 9. Feature Specs

### 9.1 Dashboard (`/`)
- **Continue where you left off** card (last lesson plus progress %).
- **Daily streak** flame, XP bar to the next level, today's goal ring (for example 50 XP/day).
- **Daily Challenge**: 5 seeded questions (same for everyone on a given date, seeded by date string).
- Track progress rings, recently earned badges, and a "Weak topics" list from quiz stats with quick links.

### 9.2 Course Map (`/learn`)
- A visual **skill-tree/map** with tracks as rows and modules as nodes, showing states: locked, available, in progress, and completed ⭐⭐⭐.
- **Soft locking**: modules unlock when their prerequisites are done. A "Skip ahead" option is available via a placement quiz (10 questions, ≥80% unlocks that track).
- Filters: Beginner, Backend path, Frontend path, TypeScript path.

### 9.3 Lesson View (`/learn/[module]/[lesson]`)
Layout on desktop, top to bottom, with a sticky lesson ToC on the right:
1. **Header**: title, level chip, estimated time, tags, ⭐ status, prev/next.
2. **Theory**: rendered MDX/extracted markdown, callouts (💡 Tip, ⚠️ Gotcha, 🎯 Interview), diagrams.
3. **Code Snippets**: one card per extracted section (Shiki-highlighted, ▶ Run, ✎ Open in editor, expected-vs-actual output).
4. **Key Takeaways** and **Common Mistakes**.
5. **Mini-Check**: 3 quick MCQs (+XP, instant feedback).
6. **Challenges**: cards (Easy/Medium/Hard), each loads into the editor dock.
7. **Editor Dock (bottom)**: resizable split with **Monaco on the left and Console/Tests on the right**, plus a toolbar (Run ⌘↵, Reset, Hint, Solution, JS/TS toggle, font size). It is collapsible and remembers its height. Drafts autosave to localStorage (debounced).

**Lesson completion rule:** theory scrolled to the end, plus at least 1 snippet run, plus the mini-check answered, plus **all required (non-hard) challenges passed**. Stars: ⭐ complete, ⭐⭐ all challenges passed, ⭐⭐⭐ all passed without opening a solution.

Mobile: the editor dock becomes a full-screen sheet, and Monaco is replaced by a lightweight CodeMirror 6 or textarea fallback.

### 9.4 Guess the Output (`/guess`)
- **Lobby**: choose topics (multi-select chips: Coercion, Equality, Hoisting/TDZ, Scope & Closures, `this`, Prototypes, Event Loop, Promises/Async, Generators, Arrays, Objects/Copying, Classes, Modern JS, TS "does it compile?", TS inferred type) or **All**. Also choose difficulty (Easy/Medium/Hard/Mixed) and length (10/20/30).
- **Modes**:
  - **Classic**: per-question timer (Easy 30 s, Medium 45 s, Hard 60 s).
  - **Blitz**: 90 s total, as many as you can, +3 s per correct answer.
  - **Survival**: 3 lives, timer shrinks every 5 correct answers.
  - **Event Loop Order**: drag-to-order the log lines (ordering question type).
- **Question UI**: the read-only highlighted code snippet, plus an answer area:
  - MCQ (4 options, with distractors such as common wrong answers), or
  - **free text** (normalized compare: trim, quote style, whitespace), or
  - **ordering** (drag log lines).
- **After answering**: ✅/❌ animation, correct output, **explanation**, and **▶ Run it** to see the real output. Every question is verified to be correct.
- Wrong answers go to the **Review deck** (spaced repetition).

### 9.5 Quiz (`/quiz`)
- **Step 1: choose scope**: a whole Track, one or more Modules, or "Everything" (JS, TS, Node, Frontend).
- **Step 2: settings**: number of questions (10/20/50), difficulty, timer per question (off/15/30/60 s), mode (Classic / Exam: no feedback until the end / Survival).
- **Question types**: single choice, **multi-select**, true/false, **fill-in-the-blank code**, **"which line throws?"** (click a line), **match pairs** (e.g. utility type ↔ result).
- **Random selection**: weighted random without repeats inside a session. Unseen questions and previously wrong questions get priority (see §10.4). Options are shuffled with a seeded shuffle so sessions can be replayed.
- **Results page**: score, accuracy, time taken, XP gained, best streak, per-topic breakdown (bar chart), list of missed questions with explanations, "Retry missed only", "Share result" (copy text), and the new personal best banner.

### 9.6 Playground (`/playground`)
A free editor with JS/TS toggle, saved named scratch files (localStorage), and a "Share via URL" option that encodes code into the URL hash with lz-string, so no server is needed.

### 9.7 Review (`/review`)
A spaced-repetition deck of missed Guess/Quiz questions and failed challenges, using Leitner boxes 1–5. "Review due today" counter on the dashboard.

### 9.8 Profile (`/profile`)
Level and XP, total time, lessons completed, accuracy per topic (radar chart), **activity heatmap** (GitHub-style, last 365 days), badges grid, settings (theme, sound, reduced motion, editor font, timer defaults), and **Export progress (JSON) / Import / Reset**.

### 9.9 Global UX
- **Command palette** (⌘K): jump to any lesson, mode, or setting.
- Keyboard shortcuts: `1–4` to pick an option, `Enter` to submit, `⌘↵` to run code, `N` for next.
- Toasts for XP gains, plus a modal for level-ups and badges.
- Fully keyboard-accessible, `prefers-reduced-motion` respected, focus rings in neon.

---

## 10. Gamification System

### 10.1 XP table
| Action | XP |
|---|---|
| Read theory (scroll to end) | +10 |
| Run a snippet (first time per snippet) | +2 |
| Mini-check correct answer | +5 |
| Challenge easy / medium / hard / boss | +25 / +50 / +100 / +250 |
| Lesson completed | +30 (⭐⭐⭐ bonus +20) |
| Guess/Quiz correct | base × difficulty (10/20/30) + time bonus |
| Daily challenge completed | +50 |
| Streak milestone (7/30/100 days) | +100/+500/+2000 |

### 10.2 Scoring (Guess & Quiz)
```
points = base[difficulty] (100 | 200 | 300)
       + round(base * 0.5 * timeRemaining / timeLimit)    // speed bonus up to +50%
points *= comboMultiplier   // 1x → 1.5x at 3 in a row → 2x at 5 → 3x at 10
wrong / timeout: combo resets; Survival loses a life
```
XP earned equals points / 10. Personal bests are stored per (scope + mode).

### 10.3 Levels & ranks
The level curve is `xpForLevel(n) = 100 * n^1.5`, which comes to about 60 levels across the full course. Ranks are named for the theme:
`Script Kiddie → Console Logger → Closure Crafter → Promise Keeper → Event Loop Whisperer → Type Wizard → Node Ninja → Frontend Architect → JS Legend`.

### 10.4 Spaced repetition (light)
Each question tracks `{ seen, correct, wrong, box (1-5), nextDue }`. A correct answer moves it up a box, and a wrong answer resets it to box 1. Selection weight is `unseen: 3, box1: 3, box2: 2, box3+: 1`, and questions that are due get a boost.

### 10.5 Achievements (sample, about 40 total)
- 🔥 *On Fire*: 10-answer combo · 🧊 *Ice Cold*: correct with under 3 s left
- 🌀 *Loop Master*: 50 event-loop questions correct · 🧟 *TDZ Survivor*: all hoisting questions correct
- 🧬 *Type Wizard*: finish the Type Challenges Arena · 🏆 *Boss Slayer*: all boss challenges
- 📅 *Committed*: 7-day streak · 💯 *Perfectionist*: 100% on a 50-question exam
- 🌙 *Night Owl*: learn after midnight · 🎯 *No Hints*: 25 challenges without hints

### 10.6 Feel
Micro-animations (XP counter roll-up, combo meter pulse, screen-edge neon flash on correct/wrong), confetti on level-up and boss completion, and optional 8-bit sound effects (off by default).

---

## 11. Progress & Local Storage

### 11.1 Keys
| Key | Content | Approx. size |
|---|---|---|
| `jslearn:v1:profile` | xp, level, streak, activity map, achievements, settings | small |
| `jslearn:v1:progress` | per-lesson status | ~30 KB at full completion |
| `jslearn:v1:questions` | per-question SRS stats | ~60 KB |
| `jslearn:v1:history` | last 100 quiz/guess sessions (capped) | ~50 KB |
| `jslearn:v1:drafts` | editor drafts per challenge (capped at about 200 entries, LRU) | ≤ 1 MB |

Drafts are kept separate so a large draft never risks corrupting core progress. All writes go through a `safeSetItem` that handles `QuotaExceededError` by trimming the history and drafts LRU.

### 11.2 Schema (TypeScript)
```ts
interface ProfileState {
  schemaVersion: 1;
  xp: number; level: number;
  streak: { current: number; longest: number; lastActiveDate: string /* YYYY-MM-DD local */ };
  activity: Record<string /* date */, number /* xp */>;
  achievements: Record<string, string /* unlockedAt ISO */>;
  settings: { theme: 'dark' | 'light' | 'system'; sound: boolean; reducedMotion: boolean;
              editorFontSize: number; defaultTimer: number; dailyGoalXp: number };
}
interface LessonProgress {
  status: 'not-started' | 'in-progress' | 'completed';
  stars: 0 | 1 | 2 | 3;
  theoryRead: boolean; snippetsRun: string[]; miniCheck?: { correct: number; total: number };
  challenges: Record<string, { passed: boolean; attempts: number; usedHint: boolean; usedSolution: boolean }>;
  lastVisited: string; completedAt?: string;
}
interface PlacementResult {           // stored in jslearn:v1:progress → placements[trackId]
  score: number; total: number; passed: boolean /* ≥ 80% */; takenAt: string;
}
```

### 11.3 Rules
- Zustand `persist` with `version` and `migrate()`. Every schema change ships with a migration and a unit test.
- **Hydration-safe**: progress-dependent UI renders after mount (`useHydrated()` hook) so it doesn't cause SSR/static-export mismatch.
- **Cross-tab sync**: listen to the `storage` event to rehydrate.
- **Export/Import**: a single JSON file with all keys and a checksum. Imports are validated with zod before they are applied.
- Streaks use the **local date**, with a "streak freeze" earned every 7 days (1 missed day forgiven).

---

## 12. Design System — Neon Yellow Dark/Light

### 12.1 Tokens (CSS variables, swapped by `data-theme`)
| Token | Dark | Light |
|---|---|---|
| `--bg` | `#0A0A0B` | `#FFFDF0` (soft yellow-cream) |
| `--surface` | `#141416` | `#FFFFFF` |
| `--surface-2` | `#1C1C20` | `#FFF8D6` |
| `--border` | `#2A2A30` | `#EDE3B0` |
| `--text` | `#F2F2F0` | `#17170F` |
| `--text-muted` | `#A1A19A` | `#5C5A45` |
| `--accent` (neon) | `#E6FF00` | `#FFE600` (used as **fill**, with dark text) |
| `--accent-text` | `#E6FF00` | `#7A6A00` (**AA-contrast** yellow-olive for text/links on light) |
| `--accent-glow` | `0 0 24px rgb(230 255 0 / .35)` | `0 0 0 3px rgb(255 230 0 / .45)` |
| `--success` | `#3DFF9A` | `#0b7a43` |
| `--danger` | `#FF4D6D` | `#D62846` |
| `--info` | `#4DD8FF` | `#0277BD` |

> ⚠️ Neon yellow text on a white background fails WCAG contrast. In light mode yellow is used for **fills, highlights, borders, and glows**, and text uses `--accent-text`. All text pairs must pass AA, which is checked with an automated contrast test.

### 12.2 Visual language
- Fonts: **Geist** or **Inter** for UI, **JetBrains Mono** for code.
- The dark theme has an "arcade terminal" vibe: subtle grid/scanline background, neon glow on primary buttons and active nav, and a glowing progress ring.
- The light theme has a "highlighter on paper" vibe: yellow marker underline on headings and soft yellow cards.
- Custom **Monaco themes** (`neon-dark`, `neon-light`) and a **Shiki theme** that match the tokens.
- Theme toggle shows an animated sun/moon icon. The default follows system preference, and there is no flash on load thanks to `next-themes`.
- Respect `prefers-reduced-motion` by disabling glow pulses, confetti, and screen flashes.

---

## 13. Question Banks — Volume & Authoring

### 13.1 Targets
| Bank | Target (v1) | Stretch |
|---|---|---|
| **Guess the Output (JS)** | **350** | 600 |
| **Guess the Output (TS: compiles? / inferred type?)** | **100** | 200 |
| **Quiz (JS)** | **500** | 900 |
| **Quiz (TS)** | **200** | 350 |
| **Quiz (Node.js)** | **150** | 250 |
| **Quiz (Frontend/Browser)** | **150** | 250 |
| Mini-checks (3 per lesson) | ~400 | — |

Distribution: about 35% easy, 40% medium, and 25% hard. Each topic has **at least 15 questions** so a filtered quiz doesn't repeat.

### 13.2 Schemas
```ts
interface GuessQuestion {
  id: string;                        // 'go-coercion-012'
  topic: TopicId; tags: string[];
  difficulty: 1 | 2 | 3;
  language: 'js' | 'ts';
  runtime: 'worker' | 'node-shim';
  code: string;
  kind: 'mcq' | 'text' | 'ordering' | 'compiles' | 'inferred-type';
  options?: string[];                // for mcq (correct one included)
  answer: string | string[];         // exact console output lines or option
  explanation: string;               // markdown, required
  timeLimitSec?: number;
  sourceRef?: string;                // e.g. 'Module_02/CH06 §4' — links back to the lesson
}
interface QuizQuestion {
  id: string; topic: TopicId; module: ModuleId; difficulty: 1 | 2 | 3;
  kind: 'single' | 'multi' | 'boolean' | 'fill-code' | 'which-line' | 'match';
  prompt: string; code?: string;
  options?: string[]; answer: number | number[] | string | Record<string, string>;
  explanation: string; lessonId?: string;   // "Learn more" deep link
}
```

### 13.3 Authoring workflow
1. **Seed** draft Guess questions by mining the **1,078 `// Output:` comments**. Wrong-answer distractors come from a table of common misconceptions (e.g. `"[object Object]"`, `NaN`, `undefined`, `TypeError`).
2. **Bulk-author** the rest by topic (AI-assisted drafting is fine) as JSON files.
3. **Verify automatically** (`scripts/verify-questions.ts`):
   - It runs every Guess question's code in Node `vm` with the **same console formatter** the browser uses, and fails CI if the output ≠ `answer`.
   - For `compiles`/`inferred-type`, it uses the TypeScript compiler API (`getPreEmitDiagnostics`, `checker.typeToString`).
   - It also runs every challenge's **reference solution** against its tests, which must pass, and the **starter code**, which must fail.
4. **Validate** schemas, unique ids, at least 15 questions per topic, explanation present, and options containing the answer (`scripts/validate-content.ts`).
5. Produce a **coverage report** listing questions per topic and difficulty, plus lessons without challenges.

---

## 14. Quality, Testing & CI

- **Unit (Vitest)**: scoring, combo, XP/levels, streak and date edge cases (midnight, DST), SRS selection, seeded shuffle, store migrations, value formatter (snapshot vs real Node `util.inspect` for about 200 values), output normalizer.
- **Sandbox tests**: timeouts kill infinite loops, async completion detection, error line mapping, console method coverage, iframe isolation (no access to the parent's `localStorage`).
- **E2E (Playwright)**: complete a lesson, pass a challenge, finish a quiz, check that progress persists after reload, theme toggle has no flash, and export→reset→import restores state.
- **Accessibility**: `@axe-core/playwright` on key pages, plus a contrast test for both themes.
- **Performance budget**: Lighthouse ≥ 90. Monaco is lazy-loaded only when the editor dock opens. The question banks are code-split per topic.
- **GitHub Actions**: `lint → typecheck → extract → validate-content → verify-questions → test → build → (deploy to GitHub Pages on master)`.

---

## 15. Implementation Phases & Milestones

### Phase 0 — Prep (½ week)
- Fix the content issues from §2 (`callee`, duplicates, folder typo) and normalize section dividers.
- Scaffold `/web` (Next.js, TS, Tailwind v4, ESLint, Vitest, Playwright). Add `web/.next`, `web/out`, and `web/content/generated` to `.gitignore`.
- **Done when:** `npm run dev` shows a themed empty shell, and CI runs.
- **Status: ✅ done.** The shell ships:
  - Neon dark/light tokens with no-flash theming and a System/Dark/Light toggle.
  - A navbar, a home page, and a skip link.
  - `withBase()` for GitHub Pages and `jslearn:` storage keys.
  - Tests: Vitest (26 tests: token↔CSS sync, WCAG contrast, base path, toggle) and Playwright (4 smoke tests against `out/`).
  - `.github/workflows/web.yml`: `lint → typecheck → format → unit → build → e2e`, then deploy to Pages on `master`.

### Phase 1 — Foundation (1–1.5 weeks)
- Theme tokens, dark/light toggle, layout, navbar, and the XP bar placeholder.
- `curriculum.ts` for all tracks (🆕 lessons stubbed as "Coming soon").
- `extract-lessons.ts` working for all 3 divider styles. All 📄 lessons render theory and snippets.
- Course map, module page, and lesson page (read-only).
- **Done when:** all about 60 existing lessons are browsable with highlighted code in both themes.
- **Status: ✅ done.** What ships:
  - **Content pipeline.** `web/content/curriculum.ts` maps every lesson file to 6 tracks and 44 modules. All 138 lessons are real files, so none are stubbed. A new module, **3.11 Interview Gotchas**, holds the 5 snippet files. Snippet sections are also attached to the lessons they reinforce as "Interview gotchas" extras.
  - **Extractor.** `web/scripts/extract-lessons.ts` runs on Node's built-in type stripping (no build step) through `predev` and `prebuild`. It writes `content/generated/course.json` plus one JSON file per lesson. The run fails on a missing file, a duplicate slug or a missing extra section, and it warns about orphan `CH` files. Lesson keys use the form `<moduleId>/<slug>`, which is the key progress tracking will use.
  - **Parser.** `web/src/lib/content/parse-lesson.ts` turns header comments into structured theory: headings, paragraphs, nested lists, box tables and diagrams. It also handles numbered sections (including indented ones), the preamble, the conclusion and `// Output` counts.
  - **Pages.** `/learn/` is the course map. `/learn/<module>/` is the module page. `/learn/<module>/<lesson>/` is the lesson page: theory, setup, numbered code sections, takeaways, extras, prev/next and an "On this page" sidebar. Project lessons such as the Express TS template list every file.
  - **Highlighting.** Shiki (build time) uses dual themes, github-light and github-dark, switched with CSS variables, so no JS ships for highlighting. A custom neon Shiki theme is a later polish item.
  - **Tests.** Vitest now has 315 tests. They cover the parser fixtures and run the real parser over every curriculum file (sequential sections, files exist, unique slugs). Playwright has 8 tests: navigation, highlight colors changing with the theme, the project lesson, and all 138 lesson URLs returning highlighted HTML.

### Phase 2 — Sandbox & Editor (1.5 weeks)
- Worker runner, console capture, Node-style formatter, timeout kill, async completion.
- Monaco editor dock with JS/TS, TS transpile and diagnostics, ▶ Run on snippet cards, expected-vs-actual diff.
- Challenge engine (tests, hints, solutions) and the first 3 challenges for 10 lessons.
- **Done when:** a user can run any browser-safe snippet and pass or fail a challenge.
- **Status: ✅ done.** What ships, and where it departs from §7.4 and §8:
  - **Sandbox** (`web/src/lib/sandbox/`). Each run gets a fresh module Worker (`sandbox.worker.ts`, bundled by Turbopack) that sends a heartbeat every 200 ms. The supervisor kills the worker after 2 s without a heartbeat (busy loop) or after 15 s in total (a timer that never stops). A run is "done" when no timers are pending and the microtask queue is empty. As in Node, an uncaught error or an unhandled rejection ends the run. Errors report the editor line, and Monaco marks it.
  - **Formatter.** `format.ts` and `console.ts` port Node's `util.inspect`/`util.format` and the `Console` methods. Vitest compares them to real `node:util` and `Console` output on 128 cases. Known gap: the result of an `async` function prints `Promise { <pending> }`, even when Node would show it resolved.
  - **TS transpile uses Sucrase, not `typescript.transpileModule`.** It is about 30× smaller in the worker, it keeps line numbers, and it handles ESM `import`/`export`. Runtime `namespace`/`enum`-merging and decorators, which Sucrase can't emit faithfully, make a section view-only.
  - **Section programs are built at extract time** (`src/lib/content/runnable.ts`, TypeScript AST). Many lesson sections use functions or classes declared in earlier sections. Each section gets a program containing the declarations it depends on, with lines blanked rather than removed so line numbers match. Borrowed lines are muted in the editor, and the card says "uses code from section N".
  - **Runnable content.** 897 of 1187 sections run in the browser. The rest are view-only, with a reason: `node` (178, Node APIs, for the Phase 6 node-shim), `dom` (75), `react` (9), `module` (6) and `ts-compiler` (7). `npm run verify:snippets` (in CI) runs all of them in Node workers. It fails on any unexpected error, and 1780 of 1845 `// Output:` comments match exactly; the rest are informal prose.
  - **Expected output.** The diff is lenient: it ignores quote style and trailing explanations, and accepts "a / b" lists. It shows "n/m seen" under each run.
  - **Editor.** Monaco 0.58 is self-hosted: `scripts/copy-monaco.mjs` copies it to `public/monaco/` (gitignored), so it works offline and on Pages without a CDN. It loads only when the dock opens. Its TS service is strict with `moduleDetection: force`, so lessons don't clash on global names. The dock can be resized and minimized and has A−/A+ and Ctrl/Cmd+Enter. Drafts autosave to `jslearn:v1:drafts`, debounced, and are also saved on run and on page hide. Narrow or touch screens get a plain textarea instead of Monaco.
  - **Challenges** live at `web/content/challenges/<moduleId>/<lesson>.ts`, keyed by lesson key, not at `<lessonId>.ts`. There are 30 (3 each for 10 lessons, easy/medium/hard = 20/35/50 XP), including an `expectedConsole` event-loop challenge and TS `mustCompile`/`mustNotCompile` ones. `challenges.test.ts` type-checks every challenge, checks that each solution passes, and checks that each starter fails. Tests run inside their own block after the user code. Hints reveal one at a time, and the Solution button asks for confirmation and is highlighted after 3 failed runs. Attempt counts are kept in memory until Phase 3 moves them into the progress store.
  - **Static export on Windows.** Next 16 writes per-segment RSC files into nested folders on Windows, which broke client-side navigation. `scripts/fix-export-segments.mjs` runs after `next build` and flattens them; on Linux it does nothing.
  - **Tests.** Vitest has 534 tests (sandbox, formatter, harness in real Node workers, section programs, challenges). Playwright has 12: a snippet runs and matches its output, an infinite loop is stopped, a challenge fails with the starter and passes with the solution (and the draft survives a reload), and the dock minimizes and restores.

### Phase 3 — Progress & Gamification (1 week)
- Zustand stores with persistence, migrations, and export/import/reset.
- Lesson completion rules, stars, XP, levels, streaks, activity heatmap, achievements, toasts and modals, and the dashboard.
- **Done when:** progress survives reload and XP/streaks/badges work end-to-end.
- **Status: ✅ done.** What ships, and where it departs from §9–§11:
  - **Engine** (`web/src/lib/progress/engine.ts`). One pure reducer, `(state, event, now) → (state, effects)`, handles all of it: XP, local-date streaks with freezes, lesson completion and stars, and badges. Its events are `visit`, `read`, `snippet-run`, `challenge-help` and `challenge-result`. Level and rank are derived from XP and never stored (`levels.ts`, `100·(n−1)^1.5`, the 9 ranks of §10.3). Badges are checked against the whole state, so they never depend on event order, and an imported backup re-checks them all on the next visit.
  - **Storage.** One Zustand store is persisted as two keys, `jslearn:v1:profile` and `jslearn:v1:progress`, through a split storage adapter. It skips unchanged writes, syncs across tabs through the `storage` event, and every read goes through `normalize()` (`schema.ts`). A field that's broken is repaired on its own, and garbage becomes defaults. `migrate()` is wired up for future schema versions. `safeSetItem` handles `QuotaExceededError` by dropping the oldest half of the drafts. Drafts are capped at 200 and the oldest saved are dropped first. Phase 2's in-memory attempt counter now lives in progress.
  - **Completion rule.** You must reach the end of the lesson (an IntersectionObserver marker after the last section), run at least one snippet (if any section is runnable) and pass every easy and medium challenge. ★★ means every challenge passed, hard ones included. ★★★ means all that without opening a solution. A lesson with no runnable code and no challenges gets ★★★ for reading it. **The mini-check (3 MCQs) is deferred to Phase 5**, when the question banks exist. A solved challenge gives its XP unless the solution was opened.
  - **XP.** 10 for reading, 2 for each new snippet run, the challenge's own `xp` (20/35/50), 30 for a completed lesson and 20 more for ★★★. The 7/30/100-day streak badges add 100/500/2000 XP. The daily goal is 50 XP by default and can be changed.
  - **Badges** (`achievements.ts`). 21 for now: snippets, lessons, stars, "Module master", challenges (first, first-try, hard, 10, 25 without help), streaks, daily goal, night owl and levels. Quiz and Guess badges come with those modes.
  - **Feedback.** XP toasts (merged when they arrive within 2.5 s), lesson-complete toasts and **badge toasts**, plus a **level-up modal** with confetti. Badges are toasts rather than modals, because the very first snippet run already unlocks one. A "Reduce motion" setting adds to `prefers-reduced-motion`.
  - **UI.**
    - The navbar pill shows streak, level, XP bar and XP, and links to `/profile/`.
    - The home dashboard shows continue/up next, level, today's goal ring and streak with freezes, track progress and recent badges.
    - The course map shows track and module progress, and the module page shows per-lesson stars.
    - Lesson pages have a status chip, a "Complete this lesson" checklist with star criteria, and challenge cards marked ✓ Passed or with an attempt count.
    - `/profile/` shows level and rank, stats, a 53-week heatmap, all badges, settings (daily goal, reduce motion, editor font) and **Export / Import / Reset**.
  - **Backups** (`backup.ts`). A JSON file with every `jslearn:` key and an FNV-1a checksum. Imports are rejected for bad JSON, the wrong format, a newer version or a checksum mismatch. Known keys are normalized before anything is written, and the user confirms with a summary first. Reset keeps the theme and editor layout. **Validation is handwritten, not zod**: it is the same `normalize()` that guards every read, and it keeps about 50 KB of zod out of every page's bundle.
  - **Deferred.** Soft locking and the placement quiz move to Phase 5, which brings the questions they need; until then every module stays open. Sound effects and the command palette move to Phase 10.
  - **Tests.** Vitest has 570 tests: the engine (completion, stars, XP-once rules, streaks and freezes, badges, level-ups), normalization, backup round-trip and rejection, and the quota trim. Playwright has 17: XP and a badge survive a reload, completing a lesson with ★★, the level-up dialog, profile export → reset → import, and a damaged backup being rejected.

### Phase 4 — Guess the Output (1 week)
- Lobby, Classic/Blitz/Survival/Ordering modes, timers, scoring and combo, explanations, ▶ Run it.
- Seed script, verify script, and **the first 200 verified questions**.
- **Done when:** a learner can play all four modes, every answer is proven against a real run, and score, XP and records persist.
- **Status: ✅ done.** What ships, and where it departs from §9.4 and §13:
  - **Multiple choice only.** Every question is a 4-option quiz, and each option is the exact console output (lines joined with `\n`). The free-text and drag-to-order kinds in §9.4 and §13.2 are dropped: nothing typed has to be normalized or graded, and the verifier is a plain string comparison. `GuessQuestion` loses `kind`, `runtime` and `timeLimitSec`. Event Loop Order is the same MCQ with each option a full ordering of the log lines, over the questions tagged `order`.
  - **Bank** (`web/content/questions/guess-output/`). 200 JS questions in 13 topics (coercion, equality, hoisting/TDZ, scope, `this`, prototypes, event loop, promises, generators, arrays, objects, classes, modern JS), at least 15 each, split 67 easy / 81 medium / 52 hard (about 33/40/26%). Each file is TypeScript rather than JSON so the code reads as code, and each topic is its own dynamic-import chunk. Every question has an explanation, and 15 of them (all in the event loop topic) are tagged `order`, which is the whole pool of Event Loop Order. The TS "compiles?" and "inferred type?" kinds are not part of this phase, and the 350-question v1 target is still ahead.
  - **Verification** (`npm run verify:questions`, in CI). It validates the structure (`src/lib/guess/validate.ts`: unique ids, 4 distinct options containing the answer, an explanation, at least 15 per topic) and then runs each snippet in the sandbox harness under Node workers, the same formatter the browser uses, and requires the output to equal `answer`, with `console.log` only and no uncaught error. A Vitest test runs the structural checks on the shipped bank too.
  - **Seed script** (`scripts/seed-guess-output.ts`). It runs every short lesson section that has `// Output:` comments on its own, keeps the 110 whose comments match the real output line for line, strips the comments and proposes misconception-based distractors. It writes to the git-ignored `content/generated/question-drafts.json`, which is a drafting aid; the shipped bank is curated by hand.
  - **Modes** (`web/src/lib/guess/`, all pure and tested). Classic: 10/20/30 questions with a 30/45/60 s timer by difficulty. Blitz: one 90 s clock, +3 s per correct answer, and the clock only runs while a question is open. Survival: 3 lives, and the timer drops 3 s for every 5 correct answers (never under 8 s). Event Loop Order: Classic timers plus 15 s. Scoring follows §10.2 exactly, and XP is points / 10, awarded per answer.
  - **Settings travel in the URL** (`/guess/play/?mode=…&topics=…&seed=…`), so a refresh replays the same questions and options (seeded shuffle). "Retry missed" plays an exact `ids` list and never sets a personal best.
  - **Selection and spaced repetition.** Weighted sampling without repeats (unseen 3, box 1 → 3, box 2 → 2, box 3+ → 1, doubled when due) using the per-question Leitner stats, which now persist under `jslearn:v1:questions`. The last 100 rounds persist under `jslearn:v1:history`. Both are normalized on read and import, and both are included in backups and in Reset. The Review page that reads the stats arrives in Phase 5.
  - **UI.** `/guess/` is a three-step lobby (mode cards with their timer rule, topic checkboxes with live counts and Select all / Clear, difficulty and length) beside a sticky "Your round" summary with the Start button, the personal best for that setup, the scoring rules, your record and recent rounds. On phones the summary moves below and a sticky bar keeps Start in reach. `/guess/play/` shows the timer bar, score, combo and lives, the code, the options (keys 1–4) and, after answering, the result, the explanation, **▶ Run it** (the real sandbox) and Next (N). Blitz auto-advances and leaves explanations for the results page. The results page shows score, accuracy, best combo, XP, a per-topic breakdown, a personal-best banner, every missed question with its explanation, and Play again / Retry missed / Copy result. Code is coloured by a small client-side tokenizer, because Shiki only runs at build time.
  - **Progress integration.** `guess-answer` and `guess-finish` are new engine events, and `ProgressData.guess` holds the totals. Seven new badges bring the total to 28: First guess, Mind reader (100 correct), On fire (10 in a row), Ice cold (correct with under 3 s left), Perfect round, Loop master (50 event loop answers) and TDZ survivor (25 hoisting answers; changed from "all", since the bank grows). The level-up modal is held until the round ends, so a timed question is never covered.
  - **Shell and branding** (done alongside Phase 4). The platform is now named **Event Loopers** (see §17), with a new tagline. The top navbar became a left sidebar (`Sidebar.tsx`): a floating card that is only as tall as its content, holding the logo, the XP pill, the navigation with icons and the theme toggle. On phones it is a top bar with a fold-out menu. The home page no longer lists the game modes; it links to Learn and Guess the Output directly. Every emoji in the UI was replaced by a [lucide-react](https://lucide.dev) icon, badges included: they store an icon name (`src/lib/icons.ts`).
  - **Tests.** Vitest has 611 tests (+41: scoring, session, selection, SRS, records, tokenizer, URL config, engine events and badges, backup, and the bank itself). Playwright has 25 (+8): a perfect round with XP, badge and history, a wrong answer with explanation and ▶ Run it, the keyboard and a timeout, Survival to the end and retry, Blitz, the lobby topic filter and summary, Event Loop Order, and the phone menu.

### Phase 5 — Quiz (1 week)
- Scope picker (track/module/topic), settings, all question types, weighted random selection, results page with breakdown, Review deck (SRS).
- **The first 400 quiz questions.**
- **Status: ✅ done.** What ships, and where it departs from §9 and §13:
  - **Option-based only.** All six kinds are picked, never typed: single, multi-select, true/false, fill-the-blank (choose the missing token), "which line throws / fails to type-check" (click the line) and match pairs (a dropdown per row). `QuizQuestion` is keyed by lesson (`lesson: "<module>/<slug>"`), which gives the module scope, the "Learn more" link and the mini-check; `answer` is always a list of numbers.
  - **Bank** (`web/content/questions/quiz/`, one file and chunk per track). 414 questions, 3 per lesson. The §13.1 targets (JS 500, TS 200, Node 150, Frontend 150) and "≥ 15 per topic" are still ahead.
  - **Verification** (`npm run verify:quiz`, in CI). Structure (`src/lib/quiz/validate.ts`); declared output is checked by a real run, with every other fill option required to differ; JS throwing-line answers are run; TypeScript line and fill answers go through the compiler. Questions of pure knowledge (most true/false, match and concept ones) are reviewed by hand only.
  - **Scope and settings** (`/quiz/`). Everything, whole tracks or any modules; 10/20/50 questions; difficulty; timer off/15/30/60 s (×1.5 for match and multi-select); Classic, Exam (no feedback, XP or toasts until the end) or Survival (3 lives). Selection is the same weighted, seeded sampling as Guess the Output.
  - **Review** (`/review/`). Missed quiz, Guess and mini-check questions that are not yet past box 4, up to 20 a round, plus lessons with unsolved challenges.
  - **Mini-check.** Each lesson ends with its 3 questions (+5 XP per first correct answer). Answering them is now part of completing a lesson; lessons completed earlier stay completed.
  - **Soft locking.** The course map says which tracks are "recommended after" another and offers a 10-question placement quiz over the prerequisite tracks (≥ 80% unlocks). No lesson is ever blocked. Locking is per track, not per module.
  - **Progress.** `quiz-answer`, `quiz-finish`, `placement` and `minicheck` events, `ProgressData.quiz`, four new badges, a "Review" card and "Weak topics" (under 80% over 3+ answers) on the dashboard.
  - **Not included.** The Daily Challenge of §9.1.

### Phase 6 — New Content Wave 1: JS gaps (2–3 weeks)
- All 🆕 lessons in Tracks 1–3, with challenges, plus 🏆 boss challenges for those modules.
- Polyfills lab. Grow the banks toward the v1 targets.
- **Status: ✅ done** (bank targets only partly met). What ships:
  - **Lessons.** The 🆕 lessons of Tracks 1–3 were already in `Module_07`–`09` and the curriculum, so this phase adds their practice.
  - **Challenges.** 3 for each of the 28 new lessons in Tracks 1–3 (`web/content/challenges/wave1/`). Lessons with challenges now need the easy and medium ones passed to count as completed; lessons already completed stay completed.
  - **Polyfills lab.** 9 challenges on the `from-scratch/polyfills-from-scratch` lesson: `map`, `reduce`, `flat`, `bind`, `curry`, `Promise.all`, a small promise, an event emitter and `deepClone`.
  - **Boss challenges.** One for each of the 16 modules with new lessons (`web/content/challenges/boss.ts`), on the module page, worth 250 XP. Two new badges: first boss and all bosses. A boss is not required to complete any lesson.
  - **Banks.** Guess the Output 265 (from 200; target 350). Quiz 570 (from 414): 390 in the JS tracks (target 500), 69 TypeScript (200), 60 Node.js (150), 51 frontend (150). The last three tracks belong to the later waves.

### Phase 7 — New Content Wave 2: TypeScript Advanced + Type Arena (1.5 weeks)
- Track 4.3–4.5 and type-checker-graded challenges.
- **Status: ✅ done.** What ships, and where it departs from §7.4 and §8.3:
  - **Lessons.** The Module_10 lessons were already in the curriculum, so this phase adds their practice.
  - **Challenges.** 3 for each of the 10 lessons that had none, a 12-puzzle Type Challenges Arena, and boss challenges for the three modules (19 bosses in all).
  - **Grading.** A challenge can carry `typeTests` (`Expect<Equal<A, B>>`, `@ts-expect-error`), appended to the learner's code and graded per test by the compiler (`web/src/lib/typecheck/`). It uses Monaco's TypeScript worker without an editor, so phones are checked too. `@ts-ignore`, `@ts-nocheck` and `@ts-expect-error` in the learner's code fail the challenge, as do syntax errors.
  - **Fixed.** Phones used to pass type checks without running them, and the editor's `lib` setting left `console` undeclared, so TypeScript challenges that log could not pass in the browser.
  - **Not included.** TypeScript quiz and Guess the Output (compiles? / inferred type?) questions.

### Phase 8 — New Content Wave 3: Node.js Backend (2 weeks)
- Node-shim worker (events, path, buffer, virtual fs, process), Express/HTTP simulator, and Track 5 lessons.
- Walkthrough of the existing `Module_04/03` template with file-tree navigation.
- **Status: ✅ done.** What ships:
  - **Simulated Node runtime** (`web/src/lib/sandbox/node/`): events, path, buffer, an in-memory fs, streams, crypto, process, the event loop's ordering, HTTP servers and a small Express. Lesson snippets and the editor run on it; `npm run extract` decides which sections qualify.
  - **Request panel.** For a program that creates a server, the editor sends requests to it and shows status, headers and body.
  - **Lessons.** The Track 5 lessons were already in the curriculum; this phase makes them runnable.
  - **Project walkthrough.** The Express template has a file tree with previous/next navigation.
  - **Diagrams.** ASCII drawings in the lessons are now SVGs (`web/public/diagrams/`), and box-drawn tables render as HTML tables.
  - **View-only.** Sections that need what a browser can't fake stay read-only, such as `node:sqlite`, worker threads, cluster, child processes, raw sockets and file watching.
  - **Not included.** Track 5 challenges, boss challenges and Node quiz or Guess the Output questions.

### Phase 9 — New Content Wave 4: Frontend (2 weeks)
- DOM iframe sandbox with an HTML/CSS/JS tri-pane, and Track 6 lessons.
- **Status: ✅ done.** What ships:
  - **Page sandbox** (`web/src/lib/sandbox/dom/`). Page code runs in an `<iframe sandbox>` without `allow-same-origin`, and the page stays interactive after the run. An iframe can't always be killed like a worker, so every loop is instrumented to stop after 2 s.
  - **Storage.** The sandbox has no real storage, so localStorage, sessionStorage, cookies and IndexedDB are in-memory and start empty on each run.
  - **Lessons.** The Track 6 lessons were already in the curriculum. Their DOM sections now run with a live preview, and the editor adds HTML and CSS panes. `web/e2e/dom-snippets.spec.ts` runs every one and checks its `// Output:` comments.
  - **Not included.** Track 6 challenges, boss challenges and quiz or Guess the Output questions. The React (`.tsx`) lesson stays read-only.

### Phase 10 — Polish & Launch (1 week)
- Command palette, playground share-URL, sounds, mobile fallback editor, a11y/perf passes, deploy to GitHub Pages, and update the root `README.md` with a link and screenshots.
- **Status: ✅ done**, except that the deploy happens when this is merged to `master`. What ships:
  - **Command palette** (Ctrl/⌘ K, or Search in the sidebar): lessons, modules, pages and settings.
  - **Playground**: JavaScript, TypeScript, Node.js and web page files, saved in the browser. A share link holds the code itself (lz-string in the URL hash); opening one never runs it.
  - **Sounds**: synthesized, off by default, switched on in the profile.
  - **Phones**: the editor fills the screen and uses a light text editor with a symbol bar.
  - **Accessibility**: `web/e2e/a11y.spec.ts` runs axe on ten pages in both themes. It led to fixes for contrast (`--success` in the light theme, syntax orange, dimmed text) and button names.
  - **404 page.**

**Total ≈ 14–17 weeks part-time.** The MVP (Phases 0–5) takes about 6–7 weeks and is already usable with existing content plus both game modes.

---

## 16. Risks & Mitigations

| Risk | Mitigation |
|---|---|
| Browser console formatting differs from Node, which would make "Guess the Output" answers ambiguous | One shared formatter used both in the browser and in `verify-questions.ts`. Answers are normalized (whitespace, quote style). |
| Node-specific ordering (`nextTick`/`setImmediate`) is not reproducible in a browser | Emulate it in the node-shim and mark those questions `runtime: 'node-shim'`. Explanations cite Node behaviour. |
| Monaco bundle size (~2–3 MB) | Lazy-load on dock open, serve from same-origin static assets, and use the CodeMirror fallback on mobile |
| User code freezes the tab | Always run in a Worker or a sandboxed iframe and kill it on timeout |
| localStorage quota or corruption | Split keys, LRU drafts, `safeSetItem`, zod-validated hydrate with fallback to defaults, export backups |
| Question quality across 1,000+ items | Mandatory explanation, automatic execution check, per-topic coverage report, and a "Report this question" button that saves locally and can be exported as an issue |
| Content drift between `Module_*` files and the platform | The platform reads the files at build time, so there is a single source of truth, and CI fails if a `source` path is missing |
| Scope creep from about 75 new lessons | Ship the MVP on existing content first, then add content in waves (Phases 6–9) |

---

## 17. Decisions Log

### Resolved
| # | Decision | Outcome |
|---|---|---|
| 1 | **Folder** | **`/web`** in the repo root. `/app` is avoided because it clashes with Next.js's `app/` router directory (it would end up as `app/app/`). |
| 2 | **Locking** | **Soft lock + placement quiz.** Modules unlock through prerequisites. Any track can be unlocked early by scoring ≥ 80% on its 10-question placement quiz, and the result is stored in `progress.placements`. |
| 3 | **Deployment** | **GitHub Pages.** `next.config.ts` uses `output: 'export'`, `basePath`/`assetPrefix` = `/<repo-name>`, `images.unoptimized: true`, and `trailingSlash: true`. Add an empty `.nojekyll` file to `out/`. Deploy with `actions/upload-pages-artifact` + `actions/deploy-pages` on push to `master`. All internal links and asset paths go through a `withBase()` helper. Dynamic routes need `generateStaticParams()`, since a static export has no runtime routing. |
| 4 | **New lessons as code files** | **Yes.** They are added as `Module_07`–`Module_12` (see §4.1). MDX in `/web/content` is used only for enrichment (callouts, diagrams, challenge prose). |

### Name
**Decision: *Event Loopers*.** It is named after the event loop, the topic the platform keeps coming back to, and it avoids the clash below. Storage keys keep the brand-neutral `jslearn:` prefix, so the rename moved no user data.

The working name *JSMastery* worked well, but **"JavaScript Mastery" / "JS Mastery" is already a large, well-known JS education brand** (YouTube channel and courses). That brings a confusion/trademark risk and SEO competition. Alternatives:

| Name | Why it fits |
|---|---|
| **Hoisted** | A JS pun; short, memorable and brandable |
| **Closure Quest** | Leans into the game feel and a core JS concept |
| **Callstack** | Developer-native; works well for levels ("stack frames") |
| **NeonScript** | Matches the neon-yellow theme |
| **JS Arcade** | Makes the Guess/Quiz game modes obvious |
| **Event Loopers** | Playful, community-sounding |

Final pick: **TBD by the owner.** The name only touches `web/content/site.ts`, the `<title>`/metadata, the logo wordmark, and the localStorage key prefix. Use a neutral prefix (`jslearn:`) now so a rename never migrates user data.

### Still open
1. **Normalize source file dividers** (recommended) or keep files as-is and use a tolerant parser.
