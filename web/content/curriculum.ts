/**
 * The course: Tracks → Modules → Lessons (PLATFORM_PLAN.md §4 / §4.1).
 * Lesson content lives in the repo's Module_* files; this file only orders and groups them.
 * Paths are relative to the repository root. Titles come from each file's header unless overridden.
 */
import type { CurriculumTrack, ExtraSource } from "../src/lib/content/types.ts";

const M01 = "Module_01-JavaScript Basics";
const M02 = "Module_02-JavaScript Intermediate";
const M03 = "Module_03-JavaScript Advance";
const M04 = "Module_04-HTTP Servers";
const M05 = "Module_05-TypeScript Basics";
const M06 = "Module_06-TypeScript Intermediate";
const M07 = "Module_07-JavaScript Essentials";
const M08 = "Module_08-JavaScript Objects and Prototypes";
const M09 = "Module_09-JavaScript Advanced Patterns";
const M10 = "Module_10-TypeScript Advanced";
const M11 = "Module_11-Node.js Backend";
const M12 = "Module_12-Frontend Engineering";
const SNIP = "JavaScript Code Snippets";

const f = (dir: string, file: string) => ({ source: `${dir}/${file}` });
const snip = (n: 1 | 2 | 3 | 4 | 5, sections?: number[]): ExtraSource => {
  const files = [
    "01-closures_and_scopes.js",
    "02-prototypes_and_objects.js",
    "03-async_programming_and_promises.js",
    "04-advanced_functions_and_context.js",
    "05-data_structures_and_concepts.js",
  ];
  return { file: `${SNIP}/${files[n - 1]}`, sections };
};

const TEMPLATE = `${M04}/03-Express TypeScript Template`;

export const curriculum: CurriculumTrack[] = [
  {
    id: "foundations",
    title: "JavaScript Foundations",
    level: "beginner",
    summary: "Values, types, operators, control flow, functions and the everyday built-ins.",
    prereqs: [],
    modules: [
      {
        id: "getting-started",
        title: "Getting Started",
        summary: "What JavaScript is, where it runs, strict mode and the console.",
        lessons: [
          f(M07, "CH 01-whatIsJavaScript.js"),
          f(M07, "CH 02-strictModeAndASI.js"),
          f(M01, "CH 03-consolelog.js"),
        ],
      },
      {
        id: "values-and-types",
        title: "Values & Types",
        summary: "The 8 data types, typeof, numbers and strings in depth.",
        lessons: [
          f(M01, "CH 01-types.js"),
          f(M01, "CH 02-typeof.js"),
          f(M07, "CH 03-numbersAndMath.js"),
          f(M07, "CH 04-strings.js"),
        ],
      },
      {
        id: "variables-and-operators",
        title: "Variables & Operators",
        summary: "var/let/const, arithmetic, comparison, logical and special operators.",
        lessons: [f(M01, "CH 04-variables.js"), f(M01, "CH 05-operators.js"), f(M01, "CH 07-operatorTypes.js")],
      },
      {
        id: "control-flow",
        title: "Control Flow",
        summary: "Conditionals and every kind of loop.",
        lessons: [f(M01, "CH 06-conditionals.js"), f(M01, "CH 08-loops.js")],
      },
      {
        id: "functions-1",
        title: "Functions I",
        summary: "Declarations, arrows, defaults, rest parameters, IIFEs and recursion.",
        lessons: [f(M01, "CH 09-functions.js")],
      },
      {
        id: "data-structures-1",
        title: "Data Structures I",
        summary: "Arrays, objects, destructuring, spread and rest.",
        lessons: [
          f(M07, "CH 05-arraysBasics.js"),
          f(M07, "CH 06-objectsBasics.js"),
          f(M07, "CH 07-destructuringSpreadRest.js"),
        ],
      },
      {
        id: "errors-json-dates-regex",
        title: "Errors, JSON, Dates & Regex",
        summary: "The practical built-ins you use every day.",
        lessons: [
          f(M07, "CH 08-errorHandling.js"),
          f(M07, "CH 09-json.js"),
          f(M07, "CH 10-datesAndIntl.js"),
          f(M07, "CH 11-regularExpressions.js"),
        ],
      },
    ],
  },
  {
    id: "under-the-hood",
    title: "JavaScript Under the Hood",
    level: "intermediate",
    summary: "Coercion, equality, scope, hoisting, `this`, prototypes, collections and modules.",
    prereqs: ["foundations"],
    modules: [
      {
        id: "coercion",
        title: "Type Coercion",
        summary: "ToNumber, ToString, ToPrimitive and ToBoolean — how JS converts values.",
        lessons: [
          f(M02, "CH 01-coercionBasics.js"),
          f(M02, "CH 02-coercionToNumber.js"),
          f(M02, "CH 03-coercionToString.js"),
          f(M02, "CH 04-coercionToPrimitive.js"),
          f(M02, "CH 05-coercionToBoolean.js"),
        ],
      },
      {
        id: "equality",
        title: "Equality",
        summary: "== vs === vs Object.is, NaN and primitive boxing.",
        lessons: [f(M02, "CH 06-equalityComparisions.js"), f(M02, "CH 07-isNan.js"), f(M02, "CH 08-boxing.js")],
      },
      {
        id: "scope",
        title: "Scope",
        summary: "Global, function, block and lexical scope.",
        lessons: [
          f(M02, "CH 09-globalScope.js"),
          f(M02, "CH 10-functionScope.js"),
          f(M02, "CH 11-blockScope.js"),
          f(M02, "CH 12-variableScoping.js"),
          f(M02, "CH 13-lexicalScoping.js"),
        ],
      },
      {
        id: "hoisting",
        title: "Hoisting & TDZ",
        summary: "undefined vs undeclared, hoisting and the temporal dead zone.",
        lessons: [f(M02, "CH 14-undefined&Undeclared.js"), f(M02, "CH 15-hoisting.js")],
      },
      {
        id: "this-and-context",
        title: "`this` & Context",
        summary: "The four binding rules and call/apply/bind.",
        lessons: [
          { ...f(M08, "CH 01-thisKeyword.js"), extras: [snip(4, [4])] },
          { ...f(M08, "CH 02-callApplyBind.js"), extras: [snip(4, [1])] },
        ],
      },
      {
        id: "objects-and-prototypes",
        title: "Objects & Prototypes",
        summary: "The prototype chain, constructors, classes and property descriptors.",
        lessons: [
          { ...f(M08, "CH 03-prototypeChain.js"), extras: [snip(2, [1, 2, 7])] },
          { ...f(M08, "CH 04-constructorFunctionsAndNew.js"), extras: [snip(2, [5])] },
          f(M08, "CH 05-es6Classes.js"),
          { ...f(M08, "CH 06-propertyDescriptors.js"), extras: [snip(2, [3, 4, 6, 8])] },
        ],
      },
      {
        id: "collections-and-symbols",
        title: "Collections & Symbols",
        summary: "Map, Set, WeakMap, WeakSet, Symbols and copying objects.",
        lessons: [
          { ...f(M08, "CH 07-mapSetWeakMapWeakSet.js"), extras: [snip(5, [3, 4, 8]), snip(2, [10])] },
          { ...f(M08, "CH 08-symbols.js"), extras: [snip(5, [7])] },
          { ...f(M08, "CH 09-shallowVsDeepCopy.js"), extras: [snip(5, [2]), snip(2, [9])] },
        ],
      },
      {
        id: "modules",
        title: "Modules",
        summary: "ES modules vs CommonJS, dynamic import and top-level await.",
        lessons: [
          { ...f(M08, "CH 10-modulesEsmVsCommonJS.mjs"), runtime: "node" },
          { ...f(M08, "CH 11-dynamicImportAndTopLevelAwait.mjs"), runtime: "node" },
        ],
      },
    ],
  },
  {
    id: "advanced-js",
    title: "Advanced JavaScript",
    level: "advanced",
    summary: "Closures, async from callbacks to the event loop, iteration, metaprogramming and patterns.",
    prereqs: ["under-the-hood"],
    modules: [
      {
        id: "functions-2",
        title: "Functions II",
        summary: "Function expressions, higher-order functions and closures.",
        lessons: [
          f(M03, "CH 01-functionExpressions.js"),
          f(M03, "CH 02-functionDeclarations.js"),
          f(M03, "CH 03-higherOrderFunctions.js"),
          { ...f(M03, "CH 05-closures.js"), extras: [snip(1)] },
        ],
      },
      {
        id: "array-mastery",
        title: "Array Mastery",
        summary: "Every array method that matters, plus modern ES2022–25 additions.",
        lessons: [
          { ...f(M03, "CH 04-arrayFunctionExpressions.js"), extras: [snip(5, [1])] },
          f(M09, "CH 01-modernJavaScriptFeatures.js"),
        ],
      },
      {
        id: "async-callbacks",
        title: "Async I — Callbacks",
        summary: "Callbacks, timers and inversion of control.",
        lessons: [
          f(M03, "CH 06-callbacks.js"),
          f(M03, "CH 07-timingFunctions.js"),
          f(M03, "CH 08-inversionOfControl.js"),
        ],
      },
      {
        id: "promises",
        title: "Async II — Promises",
        summary: "Promises, their internals, promisifying callbacks and combinators.",
        lessons: [
          { ...f(M03, "CH 09-promises.js"), extras: [snip(3, [2, 3, 5])] },
          f(M03, "CH 10-promiseInternals.js"),
          f(M03, "CH 11-callbackToPromises.js"),
          f(M09, "CH 02-promiseCombinators.js"),
        ],
      },
      {
        id: "async-await-event-loop",
        title: "Async III — async/await & the Event Loop",
        summary: "async/await, microtasks vs macrotasks and real-world async patterns.",
        lessons: [
          { ...f(M03, "CH 14-async_await.js"), extras: [snip(3, [4, 8])] },
          { ...f(M09, "CH 03-eventLoopDeepDive.js"), extras: [snip(3, [1, 9]), snip(5, [9])] },
          { ...f(M09, "CH 04-asyncPatterns.js"), extras: [snip(3, [6, 7, 10])] },
        ],
      },
      {
        id: "iteration",
        title: "Iteration Protocols",
        summary: "Iterators, generators and their async versions.",
        lessons: [
          f(M03, "CH 12-iterators.js"),
          { ...f(M03, "CH 13-generators.js"), extras: [snip(5, [5])] },
          f(M09, "CH 05-asyncIteratorsAndGenerators.js"),
        ],
      },
      {
        id: "metaprogramming",
        title: "Metaprogramming",
        summary: "Proxy, Reflect and well-known symbols.",
        lessons: [
          { ...f(M09, "CH 06-proxyAndReflect.js"), extras: [snip(5, [6])] },
          f(M09, "CH 07-wellKnownSymbols.js"),
        ],
      },
      {
        id: "functional-and-patterns",
        title: "Functional Programming & Patterns",
        summary: "FP essentials, debounce/throttle and classic design patterns.",
        lessons: [
          { ...f(M09, "CH 08-functionalProgramming.js"), extras: [snip(4, [2, 3, 6, 8, 10])] },
          { ...f(M09, "CH 09-debounceAndThrottle.js"), extras: [snip(4, [7])] },
          { ...f(M09, "CH 10-designPatterns.js"), extras: [snip(4, [5, 9])] },
        ],
      },
      {
        id: "memory",
        title: "Memory & Performance",
        summary: "Garbage collection, leaks, WeakRef and FinalizationRegistry.",
        lessons: [
          { ...f(M09, "CH 11-memoryManagementAndLeaks.js"), extras: [snip(5, [10])] },
          f(M09, "CH 12-weakRefAndFinalizationRegistry.js"),
        ],
      },
      {
        id: "from-scratch",
        title: "Implement From Scratch",
        summary: "Polyfills lab: map, reduce, bind, Promise, deepClone, EventEmitter and more.",
        lessons: [f(M09, "CH 13-polyfillsFromScratch.js")],
      },
      {
        id: "interview-gotchas",
        title: "Interview Gotchas",
        summary: "Rapid-fire tricky snippets — the questions interviewers love.",
        lessons: [
          { source: snip(1).file, slug: "closures-and-scope" },
          { source: snip(2).file, slug: "prototypes-and-objects" },
          { source: snip(3).file, slug: "async-and-promises" },
          { source: snip(4).file, slug: "functions-and-context" },
          { source: snip(5).file, slug: "data-structures-and-concepts" },
        ],
      },
    ],
  },
  {
    id: "typescript",
    title: "TypeScript",
    level: "intermediate",
    summary: "From basic annotations to conditional types and type-level puzzles.",
    prereqs: ["foundations"],
    modules: [
      {
        id: "ts-basics",
        title: "TypeScript Basics",
        summary: "Types, unions, arrays & tuples, interfaces, functions and enums.",
        lessons: [
          f(M05, "CH 01-types.ts"),
          f(M05, "CH 02-unionTypes.ts"),
          f(M05, "CH 03-arrays.ts"),
          f(M05, "CH 04-interfaces.ts"),
          f(M05, "CH 05-functions.ts"),
          f(M05, "CH 06-enums.ts"),
        ],
      },
      {
        id: "ts-intermediate",
        title: "TypeScript Intermediate",
        summary: "Narrowing, never/unknown, unions vs intersections, classes and objects.",
        lessons: [
          f(M06, "CH 01-typeNarrowing.ts"),
          f(M06, "CH 02-neverAndUnknown.ts"),
          f(M06, "CH 03-unionVsIntersection.ts"),
          f(M06, "CH 04-typesVsInterfaces.ts"),
          f(M06, "CH 05-classes.ts"),
          f(M06, "CH 06-objects.ts"),
        ],
      },
      {
        id: "ts-advanced-types",
        title: "Advanced Types",
        summary: "Generics, keyof/typeof, conditional, mapped and utility types.",
        lessons: [
          f(M10, "CH 01-genericsDeepDive.ts"),
          f(M10, "CH 02-keyofTypeofIndexedAccess.ts"),
          f(M10, "CH 03-conditionalTypesAndInfer.ts"),
          f(M10, "CH 04-mappedAndTemplateLiteralTypes.ts"),
          f(M10, "CH 05-utilityTypesComplete.ts"),
        ],
      },
      {
        id: "ts-in-practice",
        title: "TypeScript in Practice",
        summary: "satisfies, branded types, declaration files, tsconfig, decorators, Node + Express.",
        lessons: [
          f(M10, "CH 06-satisfiesAssertionsBrandedTypes.ts"),
          f(M10, "CH 07-declarationFilesAndAugmentation.ts"),
          f(M10, "CH 08-tsconfigAndStrictness.ts"),
          f(M10, "CH 09-decorators.ts"),
          { ...f(M10, "CH 11-typescriptWithNodeAndExpress.ts"), runtime: "node" },
        ],
      },
      {
        id: "type-challenges",
        title: "Type Challenges Arena",
        summary: "Type-level puzzles: MyPick, DeepReadonly, TupleToUnion and friends.",
        lessons: [f(M10, "CH 10-typeChallenges.ts")],
      },
    ],
  },
  {
    id: "node-backend",
    title: "Node.js Backend Engineer",
    level: "advanced",
    summary: "The Node runtime, core modules, HTTP, auth, data, testing and production.",
    prereqs: ["advanced-js"],
    modules: [
      {
        id: "node-runtime",
        title: "Node Runtime",
        summary: "V8, libuv, the Node event loop phases, modules and npm.",
        lessons: [
          f(M11, "CH 01-nodeArchitecture.js"),
          f(M11, "CH 02-nodeEventLoopPhases.js"),
          f(M11, "CH 03-modulesAndNpm.js"),
        ],
      },
      {
        id: "core-modules",
        title: "Core Modules",
        summary: "EventEmitter, fs & path, Buffer, streams and process.",
        lessons: [
          f(M11, "CH 04-eventEmitter.js"),
          f(M11, "CH 05-fsAndPath.js"),
          f(M11, "CH 06-buffer.js"),
          f(M11, "CH 07-streamsAndBackpressure.js"),
          f(M11, "CH 08-processAndSignals.js"),
        ],
      },
      {
        id: "http-and-rest",
        title: "HTTP & REST",
        summary: "HTTP fundamentals, a plain Node REST server and Express basics.",
        lessons: [
          f(M11, "CH 09-httpFundamentals.js"),
          { ...f(M04, "01-Plain REST API/index.js"), slug: "plain-rest-api", title: "A Plain Node.js REST Server" },
          { ...f(M04, "02-Express Server/index.js"), slug: "express-server", title: "Your First Express Server" },
        ],
      },
      {
        id: "production-express-ts",
        title: "Production Express + TypeScript",
        summary: "A walkthrough of a production-ready Express + TS template.",
        lessons: [
          {
            slug: "express-typescript-template",
            runtime: "node",
            project: {
              root: TEMPLATE,
              title: "Production Express + TypeScript Template",
              summary:
                "Config, Winston logging, correlation IDs, Zod validation, versioned routers, central error handling and graceful shutdown — read the files in request order.",
              files: [
                "package.json",
                "tsconfig.json",
                "src/server.ts",
                "src/config/index.ts",
                "src/config/logger.config.ts",
                "src/middlewares/correlation.middleware.ts",
                "src/routers/v1/index.router.ts",
                "src/routers/v1/ping.router.ts",
                "src/routers/v2/index.router.ts",
                "src/controllers/ping.controller.ts",
                "src/validators/index.ts",
                "src/validators/ping.validator.ts",
                "src/middlewares/error.middleware.ts",
                "src/utils/errors/app.error.ts",
                "src/utils/helpers/request.helpers.ts",
              ],
            },
          },
        ],
      },
      {
        id: "auth-and-security",
        title: "Auth & Security",
        summary: "Sessions vs JWT, password hashing and the OWASP Top 10 for Node.",
        lessons: [
          f(M11, "CH 10-authSessionsAndJwt.js"),
          f(M11, "CH 11-passwordHashing.js"),
          f(M11, "CH 12-securityOwasp.js"),
        ],
      },
      {
        id: "data-and-caching",
        title: "Data & Caching",
        summary: "SQL vs NoSQL, transactions, caching and job queues.",
        lessons: [f(M11, "CH 13-databasesSqlAndNoSql.js"), f(M11, "CH 14-cachingAndQueues.js")],
      },
      {
        id: "testing-and-ops",
        title: "Testing & Operations",
        summary: "Testing APIs, worker threads & cluster, observability and production.",
        lessons: [
          f(M11, "CH 15-testingApis.test.js"),
          f(M11, "CH 16-concurrencyWorkersAndCluster.js"),
          f(M11, "CH 17-observabilityAndProduction.js"),
        ],
      },
    ],
  },
  {
    id: "senior-frontend",
    title: "Senior Frontend Engineer",
    level: "advanced",
    summary: "The DOM, browser APIs, rendering performance, security, React mental models and a11y.",
    prereqs: ["advanced-js"],
    modules: [
      {
        id: "dom-and-events",
        title: "DOM & Events",
        summary: "DOM manipulation, event propagation, delegation and custom events.",
        lessons: [
          f(M12, "CH 01-domManipulation.js"),
          f(M12, "CH 02-eventsPropagationAndDelegation.js"),
          f(M12, "CH 03-customEventsAndEventTarget.js"),
        ],
      },
      {
        id: "browser-apis",
        title: "Browser APIs",
        summary: "fetch & AbortController, storage & IndexedDB, observers and Web Workers.",
        lessons: [
          f(M12, "CH 04-fetchAndAbortController.js"),
          f(M12, "CH 05-browserStorageAndIndexedDB.js"),
          f(M12, "CH 06-observers.js"),
          f(M12, "CH 07-webWorkers.js"),
        ],
      },
      {
        id: "rendering-performance",
        title: "Rendering & Performance",
        summary: "The rendering pipeline, rAF & layout thrashing and Core Web Vitals.",
        lessons: [
          f(M12, "CH 08-renderingPipeline.js"),
          f(M12, "CH 09-requestAnimationFrameAndLayoutThrashing.js"),
          f(M12, "CH 10-coreWebVitalsAndPerformance.js"),
        ],
      },
      {
        id: "browser-security",
        title: "Browser Security",
        summary: "XSS, CSRF, CSP, cookies and CORS.",
        lessons: [f(M12, "CH 11-xssCsrfAndCsp.js"), f(M12, "CH 12-cookiesAndCors.js")],
      },
      {
        id: "js-for-react",
        title: "JavaScript for React Engineers",
        summary: "Referential equality, immutability, stale closures and TypeScript with React.",
        lessons: [
          f(M12, "CH 13-referentialEqualityAndImmutability.js"),
          { ...f(M12, "CH 14-staleClosuresAndHooksMentalModel.js"), runtime: "js" },
          { ...f(M12, "CH 15-typescriptWithReact.tsx"), runtime: "ts" },
        ],
      },
      {
        id: "tooling-and-a11y",
        title: "Tooling & Accessibility",
        summary: "What bundlers really do, and accessibility essentials.",
        lessons: [
          { ...f(M12, "CH 16-bundlersAndTooling.js"), runtime: "js" },
          f(M12, "CH 17-accessibilityEssentials.js"),
        ],
      },
    ],
  },
];
