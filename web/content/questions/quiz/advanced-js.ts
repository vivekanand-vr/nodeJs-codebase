import { bank } from "./define.ts";

const { lesson, list } = bank("advanced-js");
export default list;
let q;

q = lesson("functions-2/function-expressions");
q.l(
  2,
  "Which line throws?",
  `
const a = 1;
sayHi();
const sayHi = function () {};`,
  2,
  "`const` bindings cannot be used before their declaration runs.",
);
q.f(
  2,
  "Call the function immediately.",
  `
(function () {
  console.log("now");
})___;`,
  ["()", "[]", "{}", ".run"],
  "An IIFE is invoked with parentheses right after it.",
  { prints: "now" },
);
q.s(
  3,
  "What does this print?",
  ["undefined", "function", "object", "A ReferenceError"],
  "A named function expression's name is visible only inside itself.",
  {
    code: `
const f = function inner() {};
console.log(typeof inner);`,
    prints: "undefined",
  },
);

q = lesson("functions-2/function-declarations");
q.s(
  2,
  "What does this print?",
  ["2", "1", "undefined", "A SyntaxError"],
  "Both are hoisted and the later declaration wins.",
  {
    code: `
function f() { return 1; }
function f() { return 2; }
console.log(f());`,
    prints: "2",
  },
);
q.t(
  1,
  "A function declaration can be called above the line where it is written.",
  true,
  "Declarations are hoisted with their bodies.",
);
q.m(
  2,
  "Which are function declarations or expressions that have their own `this`?",
  ["function f() {}", "const f = function () {}"],
  ["const f = () => {}", "const f = async () => {}"],
  "Arrow functions never bind `this`.",
);

q = lesson("functions-2/higher-order-functions");
q.f(
  1,
  "Keep only the even numbers.",
  `
console.log([1, 2, 3, 4].___((n) => n % 2 === 0).join());`,
  ["filter", "map", "find", "some"],
  "`filter` keeps the items that pass the test.",
  { prints: "2,4" },
);
q.t(
  1,
  "A function that returns another function is a higher-order function.",
  true,
  "So is one that accepts a function.",
);
q.s(
  2,
  "What does this print?",
  ["[ 1, NaN, NaN ]", "[ 1, 2, 3 ]", "[ 1, 2, NaN ]", "[ NaN, NaN, NaN ]"],
  "`map` passes the index as the second argument, which `parseInt` reads as the radix.",
  { code: `console.log(["1", "2", "3"].map(parseInt));`, prints: "[ 1, NaN, NaN ]" },
);

q = lesson("functions-2/closures");
q.s(
  1,
  "What does this print?",
  ["1 2", "1 1", "0 1", "2 2"],
  "The returned function keeps the variable alive between calls.",
  {
    code: `
function make() {
  let n = 0;
  return () => ++n;
}
const next = make();
console.log(next(), next());`,
    prints: "1 2",
  },
);
q.t(
  2,
  "A closure captures a variable's value at the moment the function is created.",
  false,
  "It captures the variable itself, so later changes are seen.",
);
q.s(
  3,
  "What does this print?",
  ["0 1 2", "3 3 3", "2 2 2", "0 0 0"],
  "`let` creates a new binding for each iteration.",
  {
    code: `
const fns = [];
for (let i = 0; i < 3; i++) fns.push(() => i);
console.log(...fns.map((f) => f()));`,
    prints: "0 1 2",
  },
);

q = lesson("array-mastery/array-function-expressions");
q.f(
  1,
  "Sum the numbers.",
  `
console.log([1, 2, 3].reduce((total, n) => total + n, ___));`,
  ["0", '""', "[]", "1"],
  "The second argument is the starting value.",
  { prints: "6" },
);
q.p(
  1,
  "Match each method with what it returns.",
  [
    ["map", "A new array of the same length"],
    ["find", "The first matching item"],
    ["some", "A boolean"],
    ["findIndex", "A position, or -1"],
  ],
  "Choose the method by the result you need.",
);
q.l(
  2,
  "Which line throws?",
  `
const list = [];
list.reduce((a, b) => a + b, 0);
list.reduce((a, b) => a + b);`,
  3,
  "Reducing an empty array without an initial value is a TypeError.",
);

q = lesson("array-mastery/modern-javascript-features");
q.s(
  2,
  "What does this print?",
  ["undefined", "A TypeError", "null", "0"],
  "Optional chaining stops at the first null or undefined.",
  {
    code: `
const user = {};
console.log(user.address?.city.toUpperCase());`,
    prints: "undefined",
  },
);
q.f(
  2,
  "Sort without changing the original.",
  `
const a = [3, 1, 2];
const b = a.___();
console.log(a.join(), b.join());`,
  ["toSorted", "sort", "reverse", "order"],
  "`toSorted` returns a sorted copy.",
  { prints: "3,1,2 1,2,3" },
);
q.m(
  2,
  'For which values does `x || "d"` give "d" but `x ?? "d"` keep x?',
  ["0", '""', "false"],
  ["null", "undefined"],
  "`??` only replaces null and undefined.",
);

q = lesson("async-callbacks/callbacks");
q.s(1, "What does this print?", ["A B C", "A C B", "B A C", "C B A"], "`forEach` calls its callback synchronously.", {
  code: `
const out = ["A"];
["B"].forEach((x) => out.push(x));
out.push("C");
console.log(out.join(" "));`,
  prints: "A B C",
});
q.t(1, "Node-style callbacks receive the error as their first argument.", true, "`(err, data) => {}`.");
q.m(
  2,
  "Problems with deeply nested callbacks?",
  ["Error handling is repeated at each level", "Control flow is hard to follow"],
  ["They run on several threads", "They cannot access outer variables"],
  "This is often called callback hell.",
);

q = lesson("async-callbacks/timing-functions");
q.s(
  1,
  "What does this print?",
  ["A C B", "A B C", "B A C", "C A B"],
  "Even a 0 ms timer runs after the current code finishes.",
  {
    code: `
console.log("A");
setTimeout(() => console.log("B"), 0);
console.log("C");`,
    prints: "A\nC\nB",
  },
);
q.t(
  2,
  "`setTimeout(fn, 100)` guarantees fn runs exactly 100 ms later.",
  false,
  "The delay is a minimum; the stack must be empty first.",
);
q.f(
  1,
  "Stop the repeating timer.",
  `
let n = 0;
const id = setInterval(() => {
  console.log(++n);
  ___(id);
}, 1);`,
  ["clearInterval", "stopInterval", "cancelAnimationFrame", "removeInterval"],
  "`clearInterval` cancels an interval by id.",
  { prints: "1" },
);

q = lesson("async-callbacks/inversion-of-control");
q.s(
  2,
  "What is inversion of control in callback code?",
  [
    "Handing your continuation to other code to call",
    "Running code in reverse order",
    "Calling a function recursively",
    "Using this inside a callback",
  ],
  "You trust the other code to call it correctly.",
);
q.m(
  2,
  "What could a badly behaved library do with your callback?",
  ["Call it twice", "Never call it", "Call it synchronously sometimes"],
  ["Change your variable names", "Rewrite its source code"],
  "Promises remove most of these risks.",
);
q.t(
  2,
  "A promise can only settle once, which protects against being called back twice.",
  true,
  "Later resolve or reject calls are ignored.",
);

q = lesson("promises/promises");
q.s(1, "What does this print?", ["1", "2", "1 2", "An error"], "A promise settles once.", {
  code: `new Promise((res) => { res(1); res(2); }).then((v) => console.log(v));`,
  prints: "1",
});
q.p(
  1,
  "Match each term with its meaning.",
  [
    ["pending", "Not settled yet"],
    ["fulfilled", "Resolved with a value"],
    ["rejected", "Failed with a reason"],
    ["settled", "Fulfilled or rejected"],
  ],
  "A promise moves from pending to settled once.",
);
q.s(
  2,
  "What does this print?",
  ["S E P", "P S E", "S P E", "E S P"],
  "The executor runs immediately; `then` callbacks run later.",
  {
    code: `
new Promise((res) => { console.log("S"); res(); }).then(() => console.log("P"));
console.log("E");`,
    prints: "S\nE\nP",
  },
);

q = lesson("promises/promise-internals");
q.s(2, "What does this print?", ["3", "1", "undefined", "2"], "Each `then` receives what the previous one returned.", {
  code: `
Promise.resolve(1).then((v) => v + 1).then((v) => v + 1).then(console.log);`,
  prints: "3",
});
q.t(2, "`then` callbacks are queued as microtasks.", true, "They run before the next timer.");
q.f(
  2,
  "Run code whether it succeeds or fails.",
  `
Promise.reject(new Error("x"))
  .catch(() => {})
  .___(() => console.log("done"));`,
  ["finally", "always", "done", "end"],
  "`finally` runs for both outcomes.",
  { prints: "done" },
);

q = lesson("promises/callback-to-promises");
q.f(
  2,
  "Fail the promise when the callback gets an error.",
  `
const read = (cb) => cb(new Error("nope"));
new Promise((resolve, reject) => {
  read((err, data) => (err ? ___(err) : resolve(data)));
}).catch((e) => console.log(e.message));`,
  ["reject", "resolve", "console.log", "return"],
  "Errors go to `reject`.",
  { prints: "nope" },
);
q.t(
  1,
  "Node ships `util.promisify` to wrap error-first callback functions.",
  true,
  "It returns a promise-based version.",
);
q.s(
  2,
  "When wrapping a callback API, where is the old function called?",
  ["Inside the new Promise executor", "After then()", "Inside catch()", "Outside, before creating the promise"],
  "The executor runs it and connects the callback to resolve/reject.",
);

q = lesson("promises/promise-combinators");
q.p(
  2,
  "Match each combinator with its behaviour.",
  [
    ["Promise.all", "Rejects as soon as one rejects"],
    ["Promise.allSettled", "Waits for every outcome"],
    ["Promise.race", "Settles with the first to settle"],
    ["Promise.any", "Fulfills with the first success"],
  ],
  "Choose by how failures should be treated.",
);
q.s(2, "What does this print?", ["fulfilled rejected", "1 x", "An error", "rejected"], "`allSettled` never rejects.", {
  code: `
Promise.allSettled([Promise.resolve(1), Promise.reject("x")])
  .then((r) => console.log(r[0].status, r[1].status));`,
  prints: "fulfilled rejected",
});
q.s(
  3,
  "What does this print?",
  ["AggregateError", "TypeError", "Error", "undefined"],
  "`any` rejects with an AggregateError when all inputs reject.",
  {
    code: `Promise.any([Promise.reject(1), Promise.reject(2)]).catch((e) => console.log(e.name));`,
    prints: "AggregateError",
  },
);

q = lesson("async-await-event-loop/async-await");
q.s(
  1,
  "What does an `async` function always return?",
  ["A promise", "The returned value itself", "undefined", "An iterator"],
  "Returned values are wrapped in a resolved promise.",
);
q.s(
  2,
  "What does this print?",
  ["1 3 2", "1 2 3", "3 1 2", "2 1 3"],
  "Code after `await` resumes in a later microtask.",
  {
    code: `
async function f() {
  console.log(1);
  await null;
  console.log(2);
}
f();
console.log(3);`,
    prints: "1\n3\n2",
  },
);
q.f(
  2,
  "Catch the rejection.",
  `
async function load() {
  try {
    ___ Promise.reject(new Error("offline"));
  } catch (e) {
    console.log(e.message);
  }
}
load();`,
  ["await", "return", "yield", "void"],
  "Only `await` turns the rejection into a throw inside this `try`.",
  { prints: "offline" },
);

q = lesson("async-await-event-loop/event-loop-deep-dive");
q.s(
  2,
  "What does this print?",
  ["A D C B", "A B C D", "A D B C", "D A C B"],
  "Synchronous code, then microtasks, then timers.",
  {
    code: `
console.log("A");
setTimeout(() => console.log("B"));
Promise.resolve().then(() => console.log("C"));
console.log("D");`,
    prints: "A\nD\nC\nB",
  },
);
q.m(
  2,
  "Which of these schedule microtasks?",
  ["promise.then", "queueMicrotask"],
  ["setTimeout", "setInterval"],
  "Timers schedule tasks (macrotasks).",
);
q.t(
  3,
  "A microtask that keeps queueing microtasks can starve timers and rendering.",
  true,
  "The whole microtask queue drains before the loop moves on.",
);

q = lesson("async-await-event-loop/async-patterns");
q.s(
  2,
  "Three independent requests are awaited one after another. What is the fix?",
  [
    "Start them all, then await Promise.all",
    "Add more await keywords",
    "Use forEach with async",
    "Wrap each in setTimeout",
  ],
  "Sequential awaits add the latencies together.",
);
q.t(
  2,
  "`array.forEach(async …)` waits for each callback before finishing.",
  false,
  "`forEach` ignores returned promises. Use `for…of` or `Promise.all`.",
);
q.f(
  2,
  "Wait for all the doubled values.",
  `
const double = async (n) => n * 2;
(async () => {
  const out = await Promise.___([1, 2].map(double));
  console.log(out.join());
})();`,
  ["all", "race", "any", "resolve"],
  "`map` gives promises; `all` waits for them in order.",
  { prints: "2,4" },
);

q = lesson("iteration/iterators");
q.s(
  2,
  "What does an iterator's `next()` return?",
  ["{ value, done }", "[value, done]", "The value only", "A promise"],
  "That is the iterator protocol.",
);
q.f(
  3,
  "Make the object iterable.",
  `
const range = {
  *[Symbol.___]() { yield 1; yield 2; },
};
console.log([...range].join());`,
  ["iterator", "asyncIterator", "iterate", "for"],
  "`for…of` and spread look for `Symbol.iterator`.",
  { prints: "1,2" },
);
q.m(
  1,
  "Which built-ins are iterable?",
  ["Array", "String", "Map"],
  ["A plain object"],
  "Plain objects have no `Symbol.iterator`.",
);

q = lesson("iteration/generators");
q.s(
  2,
  "What does this print?",
  ["1 2 true", "1 2 false", "1 1 false", "2 2 true"],
  "After the last `yield`, `next` reports done.",
  {
    code: `
function* g() { yield 1; yield 2; }
const it = g();
console.log(it.next().value, it.next().value, it.next().done);`,
    prints: "1 2 true",
  },
);
q.t(
  1,
  "Calling a generator function runs its body right away.",
  false,
  "It returns an iterator; the body runs on `next()`.",
);
q.s(
  3,
  "What does this print?",
  ["got hi", "got undefined", "got go", "got"],
  "The argument of the second `next` becomes the value of `yield`.",
  {
    code: `
function* g() {
  const x = yield;
  console.log("got", x);
}
const it = g();
it.next("go");
it.next("hi");`,
    prints: "got hi",
  },
);

q = lesson("iteration/async-iterators-and-generators");
q.f(
  2,
  "Loop over an async generator.",
  `
async function* g() { yield 1; yield 2; }
(async () => {
  for ___ (const n of g()) console.log(n);
})();`,
  ["await", "async", "yield", "of"],
  "`for await…of` consumes async iterables.",
  { prints: "1\n2" },
);
q.s(
  2,
  "What does `next()` of an async generator return?",
  ["A promise of { value, done }", "{ value, done } directly", "The value", "An array"],
  "Every step is asynchronous.",
);
q.t(
  2,
  "Async generators suit paginated APIs, fetching a page only when asked.",
  true,
  "The consumer pulls, so nothing is fetched early.",
);

q = lesson("metaprogramming/proxy-and-reflect");
q.f(
  2,
  "Intercept property reads.",
  `
const p = new Proxy({}, {
  ___: (target, key) => "got " + String(key),
});
console.log(p.name);`,
  ["get", "read", "has", "apply"],
  "The `get` trap runs on property access.",
  { prints: "got name" },
);
q.p(
  2,
  "Match each trap with the operation it catches.",
  [
    ["set", "obj.a = 1"],
    ["has", '"a" in obj'],
    ["deleteProperty", "delete obj.a"],
    ["apply", "fn()"],
  ],
  "Each trap mirrors an internal operation.",
);
q.t(
  3,
  "`Reflect` methods mirror the proxy traps and provide the default behaviour.",
  true,
  "Call `Reflect.get(...arguments)` to fall through.",
);

q = lesson("metaprogramming/well-known-symbols");
q.p(
  3,
  "Match each symbol with what it customises.",
  [
    ["Symbol.iterator", "for…of"],
    ["Symbol.toPrimitive", "Conversion to a primitive"],
    ["Symbol.hasInstance", "instanceof"],
    ["Symbol.toStringTag", "Object.prototype.toString"],
  ],
  "These hooks change built-in behaviour.",
);
q.s(
  3,
  "What does this print?",
  ["[object Box]", "[object Object]", "Box", "A TypeError"],
  "`toStringTag` sets the tag.",
  {
    code: `
const b = { get [Symbol.toStringTag]() { return "Box"; } };
console.log(String(b));`,
    prints: "[object Box]",
  },
);
q.t(2, "Well-known symbols are static properties of `Symbol`.", true, "For example `Symbol.iterator`.");

q = lesson("functional-and-patterns/functional-programming");
q.m(
  1,
  "What makes a function pure?",
  ["Same input gives the same output", "No side effects"],
  ["It uses no parameters", "It is written as an arrow"],
  "Pure functions are easy to test.",
);
q.s(2, "What does this print?", ["8", "7", "6", "16"], "`pipe` applies left to right: (3 + 1) × 2.", {
  code: `
const pipe = (...fs) => (x) => fs.reduce((v, f) => f(v), x);
console.log(pipe((n) => n + 1, (n) => n * 2)(3));`,
  prints: "8",
});
q.f(
  2,
  "Curry the addition.",
  `
const add = (a) => ___ a + b;
console.log(add(1)(2));`,
  ["(b) =>", "b", "return", "(a) =>"],
  "A curried function returns a function for the next argument.",
  { prints: "3" },
);

q = lesson("functional-and-patterns/debounce-and-throttle");
q.p(
  2,
  "Match the technique with the behaviour.",
  [
    ["Debounce", "Run after the calls stop"],
    ["Throttle", "Run at most once per interval"],
    ["Neither", "Run on every call"],
  ],
  "Debounce waits for quiet; throttle keeps a steady rate.",
);
q.s(
  2,
  "A search box should query only when typing pauses. Which fits?",
  ["Debounce", "Throttle", "Memoisation", "Currying"],
  "Each keystroke restarts the wait.",
);
q.f(
  2,
  "Cancel the pending call before scheduling a new one.",
  `
function debounce(fn) {
  let id;
  return (x) => {
    ___(id);
    id = setTimeout(() => fn(x), 1);
  };
}
const log = debounce(console.log);
log(1);
log(2);`,
  ["clearTimeout", "abortTimeout", "cancel", "stopTimeout"],
  "Clearing the earlier timer leaves only the last call.",
  { prints: "2" },
);

q = lesson("functional-and-patterns/design-patterns");
q.p(
  2,
  "Match each pattern with its purpose.",
  [
    ["Singleton", "One shared instance"],
    ["Factory", "Create objects behind one function"],
    ["Observer", "Notify subscribers of changes"],
    ["Strategy", "Swap algorithms at runtime"],
  ],
  "Patterns name common solutions.",
);
q.t(
  2,
  "An ES module's exported object behaves like a singleton for its importers.",
  true,
  "A module is evaluated once and cached.",
);
q.s(
  2,
  "`addEventListener` is an example of which pattern?",
  ["Observer", "Factory", "Singleton", "Decorator"],
  "Listeners subscribe and are notified.",
);

q = lesson("memory/memory-management-and-leaks");
q.t(1, "Garbage collection frees objects that can no longer be reached.", true, "Reachability from the roots decides.");
q.m(
  2,
  "Which commonly cause memory leaks?",
  ["Timers that are never cleared", "An ever-growing global cache", "Listeners that are never removed"],
  ["Using const", "Local variables in a finished function"],
  "Each keeps references alive.",
);
q.s(
  3,
  "What keeps memory alive after a DOM node is removed from the page?",
  ["A JavaScript variable still referencing it", "Its CSS class", "Its tag name", "Nothing can"],
  "Detached nodes stay while referenced.",
);

q = lesson("memory/weak-ref-and-finalization-registry");
q.f(
  3,
  "Read the target if it is still alive.",
  `
const target = { id: 1 };
const ref = new WeakRef(target);
console.log(ref.___()?.id);`,
  ["deref", "get", "value", "read"],
  "`deref` returns the target or undefined.",
  { prints: "1" },
);
q.t(
  3,
  "You can rely on a FinalizationRegistry callback running promptly.",
  false,
  "Cleanup timing is not guaranteed, and it may never run.",
);
q.s(
  2,
  "What does a WeakRef do?",
  ["Refers to an object without keeping it alive", "Freezes an object", "Copies an object", "Prevents collection"],
  "The collector may reclaim the target.",
);

q = lesson("from-scratch/polyfills-from-scratch");
q.f(
  2,
  "Complete this `map` polyfill.",
  `
function map(list, fn) {
  const out = [];
  for (let i = 0; i < list.length; i++) out.___(fn(list[i], i, list));
  return out;
}
console.log(map([1, 2], (n) => n * 3).join());`,
  ["push", "pop", "concat", "shift"],
  "Each result is appended.",
  { prints: "3,6" },
);
q.s(
  3,
  "A `bind` polyfill mainly needs which method?",
  ["apply", "map", "entries", "create_bound"],
  "It returns a function that calls the original with the stored `this` via apply.",
);
q.t(
  2,
  "A polyfill should add the method only when it is missing.",
  true,
  "Otherwise it would override the native one.",
);

q = lesson("interview-gotchas/closures-and-scope");
q.s(
  2,
  "What does this print?",
  ["undefined 20", "10 20", "undefined undefined", "A ReferenceError"],
  "The inner `var x` is hoisted and shadows the outer `x`.",
  {
    code: `
var x = 10;
(function () {
  console.log(x, 20);
  var x = 5;
})();`,
    prints: "undefined 20",
  },
);
q.s(3, "What does this print?", ["1 1", "1 2", "2 2", "2 1"], "Each call to `make` gets its own `n`.", {
  code: `
const make = () => { let n = 0; return () => ++n; };
const a = make(), b = make();
console.log(a(), b());`,
  prints: "1 1",
});
q.t(
  2,
  "Every function in JavaScript forms a closure over its outer scope.",
  true,
  "Whether or not it uses any outer variable.",
);

q = lesson("interview-gotchas/prototypes-and-objects");
q.s(
  3,
  "What does this print?",
  ["true true", "true false", "false true", "false false"],
  "Both are true because the prototype chain ends in Object.prototype.",
  {
    code: `
class A {}
const a = new A();
console.log(a instanceof A, a instanceof Object);`,
    prints: "true true",
  },
);
q.s(
  3,
  "What does this print?",
  ["b", "a", "undefined", "A TypeError"],
  'Duplicate keys collapse: both objects stringify to "[object Object]".',
  {
    code: `
const m = {};
m[{ n: 1 }] = "a";
m[{ n: 2 }] = "b";
console.log(m[{ n: 1 }]);`,
    prints: "b",
  },
);
q.f(
  3,
  "Check where the method lives.",
  `
class A { hi() {} }
console.log(Object.hasOwn(___, "hi"));`,
  ["A.prototype", "new A()", "A", "Object"],
  "Class methods are defined on the prototype.",
  { prints: "true" },
);

q = lesson("interview-gotchas/async-and-promises");
q.s(
  3,
  "What does this print?",
  ["1 4 3 2", "1 3 4 2", "1 2 3 4", "4 1 3 2"],
  "Sync first (1, 4), then the microtask (3), then the timer (2).",
  {
    code: `
console.log(1);
setTimeout(() => console.log(2), 0);
Promise.resolve().then(() => console.log(3));
console.log(4);`,
    prints: "1\n4\n3\n2",
  },
);
q.s(
  3,
  "What does this print?",
  ["x", "caught", "undefined", "An uncaught error"],
  "`return` without `await` hands the rejection to the caller, skipping the inner catch.",
  {
    code: `
async function f() {
  try { return Promise.reject("x"); }
  catch { return "caught"; }
}
f().catch((e) => console.log(e));`,
    prints: "x",
  },
);
q.t(
  2,
  "A rejected promise with no handler is reported as an unhandled rejection.",
  true,
  "Node terminates by default.",
);

q = lesson("interview-gotchas/functions-and-context");
q.s(
  3,
  "What does this print?",
  ["undefined", "A", "A ReferenceError", "null"],
  "The arrow takes `this` from the module scope, not from the object.",
  {
    code: `
const o = { name: "A", get: () => this?.name };
console.log(o.get());`,
    prints: "undefined",
  },
);
q.s(
  2,
  "What does this print?",
  ["2", "0", "3", "undefined"],
  "`length` counts parameters before the first default or rest.",
  { code: `console.log(((a, b, c = 1) => {}).length);`, prints: "2" },
);
q.t(
  2,
  "`new` ignores a function's bound `this`.",
  true,
  "Construction creates a fresh object even for bound functions.",
);

q = lesson("interview-gotchas/data-structures-and-concepts");
q.s(
  2,
  "What does this print?",
  ["3 undefined", "1 undefined", "3 0", "2 null"],
  "Writing past the end creates holes and grows `length`.",
  {
    code: `
const a = [1];
a[2] = 3;
console.log(a.length, a[1]);`,
    prints: "3 undefined",
  },
);
q.p(
  2,
  "Match each structure with its order of removal.",
  [
    ["Stack", "Last in, first out"],
    ["Queue", "First in, first out"],
    ["Set", "Unique values only"],
  ],
  "Arrays can act as stacks or queues.",
);
q.s(
  2,
  "What is the average time complexity of `map.get(key)`?",
  ["O(1)", "O(n)", "O(log n)", "O(n²)"],
  "Hash-based lookup is constant on average.",
);

/* ── Phase 6: more output questions (appended so earlier ids stay put) ── */

q = lesson("functions-2/function-expressions");
q.s(2, "What does this print?", ["3", "0", "4"], "The inner name allows recursion.", {
  code: "const f = function g(n) { return n ? g(n - 1) + 1 : 0; };\nconsole.log(f(3));",
  prints: "3",
});
q.s(2, "What does this print?", ["5", "undefined", "function"], "The arrow is called immediately.", {
  code: "const x = (() => 5)();\nconsole.log(x);",
  prints: "5",
});

q = lesson("functions-2/function-declarations");
q.s(2, "What does this print?", ["3", "undefined", "NaN"], "Declarations are usable before their line.", {
  code: "console.log(add(1, 2));\nfunction add(a, b) { return a + b; }",
  prints: "3",
});
q.s(2, "What does this print?", ["1 3", "2 2", "2 3"], "`arguments` reflects what was passed.", {
  code: "function f(a, b) { return arguments.length; }\nconsole.log(f(1), f(1, 2, 3));",
  prints: "1 3",
});

q = lesson("functions-2/higher-order-functions");
q.s(2, "What does this print?", ["18", "12", "6"], "The function is applied two times.", {
  code: "const twice = (f) => (x) => f(f(x));\nconsole.log(twice((n) => n * 3)(2));",
  prints: "18",
});
q.s(2, "What does this print?", ["1,a", "0,1,a", "true,true"], "`Boolean` keeps truthy values.", {
  code: 'console.log([0, 1, "", "a"].filter(Boolean).join());',
  prints: "1,a",
});

q = lesson("functions-2/closures");
q.s(3, "What does this print?", ["2 undefined", "2 2", "0 undefined"], "Both methods share one private `n`.", {
  code: "function make() {\n  let n = 0;\n  return { inc: () => ++n, get: () => n };\n}\nconst c = make();\nc.inc();\nc.inc();\nconsole.log(c.get(), c.n);",
  prints: "2 undefined",
});
q.s(2, "What does this print?", ["6 7", "6 8", "5 5"], "`a` is remembered as 5.", {
  code: "const add = (a) => (b) => a + b;\nconst add5 = add(5);\nconsole.log(add5(1), add5(2));",
  prints: "6 7",
});

q = lesson("array-mastery/array-function-expressions");
q.s(2, "What does this print?", ["321", "123", "6"], "`reduceRight` walks from the end.", {
  code: 'console.log([1, 2, 3].reduceRight((s, n) => s + n, ""));',
  prints: "321",
});
q.s(2, "What does this print?", ["true true", "true false", "false false"], "`every` on an empty array is true.", {
  code: "console.log([2, 4].every((n) => n % 2 === 0), [].every(() => false));",
  prints: "true true",
});

q = lesson("array-mastery/modern-javascript-features");
q.s(2, "What does this print?", ["2 3", "2 2", "3 3"], "`flat` goes one level: 1, 2 and [3].", {
  code: "console.log([1, 2, 3].at(-2), [1, [2, [3]]].flat().length);",
  prints: "2 3",
});
q.s(2, "What does this print?", ["9,2,3 1,2,3", "9,2,3 9,2,3", "1,2,3 1,2,3"], "`with` returns a changed copy.", {
  code: "const a = [1, 2, 3];\nconsole.log(a.with(0, 9).join(), a.join());",
  prints: "9,2,3 1,2,3",
});

q = lesson("async-callbacks/callbacks");
q.s(2, "What does this print?", ["A\nB", "B\nA", "A"], "A plain callback runs synchronously.", {
  code: 'function f(cb) { cb(); console.log("B"); }\nf(() => console.log("A"));',
  prints: "A\nB",
});
q.s(
  2,
  "What does this print?",
  ["now\ndone\nlater", "now\nlater\ndone", "later\nnow\ndone"],
  "The timer fires after the whole script.",
  {
    code: 'try {\n  setTimeout(() => console.log("later"), 0);\n  console.log("now");\n} finally {\n  console.log("done");\n}',
    prints: "now\ndone\nlater",
  },
);

q = lesson("async-callbacks/timing-functions");
q.s(2, "What does this print?", ["B\nA", "A\nB", "B"], "The shorter delay fires first.", {
  code: 'setTimeout(() => console.log("A"), 10);\nsetTimeout(() => console.log("B"), 0);',
  prints: "B\nA",
});
q.s(3, "What does this print?", ["2\n2", "0\n1", "1\n2"], "The callbacks run after the loop has finished.", {
  code: "for (var i = 0; i < 2; i++) setTimeout(() => console.log(i), 0);",
  prints: "2\n2",
});

q = lesson("async-callbacks/inversion-of-control");
q.s(2, "What does this print?", ["2", "1", "0"], "The library decides how often to call you.", {
  code: "let calls = 0;\nconst lib = (cb) => { cb(); cb(); };\nlib(() => calls++);\nconsole.log(calls);",
  prints: "2",
});
q.s(3, "What does this print?", ["hi", "hi\nhi", "undefined"], "A guard protects against double calls.", {
  code: 'const once = (f) => { let done = false; return () => { if (!done) { done = true; f(); } }; };\nconst g = once(() => console.log("hi"));\ng();\ng();',
  prints: "hi",
});

q = lesson("promises/promises");
q.s(2, "What does this print?", ["ok", "no", "undefined"], "A catch that returns recovers the chain.", {
  code: 'Promise.reject(new Error("no")).catch(() => "ok").then((v) => console.log(v));',
  prints: "ok",
});
q.s(2, "What does this print?", ["number", "object", "undefined"], "Nested promises are flattened.", {
  code: "Promise.resolve(Promise.resolve(2)).then((v) => console.log(typeof v));",
  prints: "number",
});

q = lesson("promises/promise-internals");
q.s(3, "What does this print?", ["undefined", "2", "1"], "Without `return` the next step gets undefined.", {
  code: "Promise.resolve(1)\n  .then((v) => { v + 1; })\n  .then((v) => console.log(v));",
  prints: "undefined",
});
q.s(3, "What does this print?", ["1", "2", "undefined"], "A non-function handler is ignored.", {
  code: "Promise.resolve(1).then(2).then((v) => console.log(v));",
  prints: "1",
});

q = lesson("promises/callback-to-promises");
q.s(2, "What does this print?", ["up", "undefined", "1"], "Extra timer arguments are passed to the callback.", {
  code: 'const sleep = (ms) => new Promise((r) => setTimeout(r, ms, "up"));\nsleep(1).then((v) => console.log(v));',
  prints: "up",
});
q.s(3, "What does this print?", ["a", "err", "a\nerr"], "The first settlement wins.", {
  code: 'const p = new Promise((res, rej) => { res("a"); rej(new Error("b")); });\np.then(console.log, () => console.log("err"));',
  prints: "a",
});

q = lesson("promises/promise-combinators");
q.s(2, "What does this print?", ["1,2", "2", "1"], "Plain values are accepted and order is kept.", {
  code: "Promise.all([1, Promise.resolve(2)]).then((v) => console.log(v.join()));",
  prints: "1,2",
});
q.s(3, "What does this print?", ["fast", "slow", "undefined"], "A plain value is already settled.", {
  code: 'const slow = new Promise((r) => setTimeout(r, 10, "slow"));\nPromise.race([slow, "fast"]).then(console.log);',
  prints: "fast",
});

q = lesson("async-await-event-loop/async-await");
q.s(2, "What does this print?", ["true", "false", "1"], "Async functions always return promises.", {
  code: "const f = async () => 1;\nconsole.log(f() instanceof Promise);",
  prints: "true",
});
q.s(3, "What does this print?", ["2", "1", "undefined"], "`await` turns the rejection into a throw.", {
  code: "async function f() {\n  try { await Promise.reject(1); }\n  catch (e) { return e + 1; }\n}\nf().then(console.log);",
  prints: "2",
});

q = lesson("async-await-event-loop/event-loop-deep-dive");
q.s(3, "What does this print?", ["2\n3\n1", "2\n1\n3", "1\n2\n3"], "New microtasks run before the next task.", {
  code: "setTimeout(() => console.log(1));\nPromise.resolve().then(() => {\n  console.log(2);\n  Promise.resolve().then(() => console.log(3));\n});",
  prints: "2\n3\n1",
});
q.s(
  3,
  "What does this print?",
  ["a1\nb\nend\na2", "a1\nb\na2\nend", "a1\nend\nb\na2"],
  "`b` runs synchronously; only the continuation waits.",
  {
    code: 'async function a() {\n  console.log("a1");\n  await b();\n  console.log("a2");\n}\nasync function b() { console.log("b"); }\na();\nconsole.log("end");',
    prints: "a1\nb\nend\na2",
  },
);

q = lesson("async-await-event-loop/async-patterns");
q.s(2, "What does this print?", ["a b", "b a", "b b"], "Results follow input order, not finish order.", {
  code: 'const wait = (ms, v) => new Promise((r) => setTimeout(r, ms, v));\n(async () => {\n  const [a, b] = await Promise.all([wait(10, "a"), wait(1, "b")]);\n  console.log(a, b);\n})();',
  prints: "a b",
});
q.s(3, "What does this print?", ["5\n1", "1\n5", "5"], "`for…of` with `await` is sequential.", {
  code: "(async () => {\n  for (const ms of [5, 1]) {\n    await new Promise((r) => setTimeout(r, ms));\n    console.log(ms);\n  }\n})();",
  prints: "5\n1",
});

q = lesson("iteration/iterators");
q.s(2, "What does this print?", ["true", "false", "undefined"], "There is only one value.", {
  code: "const it = [1][Symbol.iterator]();\nit.next();\nconsole.log(it.next().done);",
  prints: "true",
});
q.s(3, "What does this print?", ["b", "a,b", "a"], "Spreading continues from where the iterator is.", {
  code: 'const it = "ab"[Symbol.iterator]();\nit.next();\nconsole.log([...it].join());',
  prints: "b",
});

q = lesson("iteration/generators");
q.s(3, "What does this print?", ["1", "1,2", "2"], "Spread ignores the return value.", {
  code: "function* g() {\n  yield 1;\n  return 2;\n}\nconsole.log([...g()].join());",
  prints: "1",
});
q.s(3, "What does this print?", ["1,2", "1", "2"], "`yield*` delegates to another generator.", {
  code: "function* a() { yield 1; yield* b(); }\nfunction* b() { yield 2; }\nconsole.log([...a()].join());",
  prints: "1,2",
});

q = lesson("iteration/async-iterators-and-generators");
q.s(2, "What does this print?", ["a\nb", "b\na", "a"], "`for await` unwraps each item in order.", {
  code: '(async () => {\n  for await (const x of [Promise.resolve("a"), "b"]) console.log(x);\n})();',
  prints: "a\nb",
});
q.s(3, "What does this print?", ["end", "start\nend", "end\nstart"], "Nothing runs until `next` is called.", {
  code: 'async function* g() { console.log("start"); yield 1; }\ng();\nconsole.log("end");',
  prints: "end",
});

q = lesson("metaprogramming/proxy-and-reflect");
q.s(3, "What does this print?", ["0 2", "2 2", "0 undefined"], "Only `length` is intercepted.", {
  code: 'const p = new Proxy([1, 2], { get: (t, k) => (k === "length" ? 0 : Reflect.get(t, k)) });\nconsole.log(p.length, p[1]);',
  prints: "0 2",
});
q.s(
  2,
  "What does this print?",
  ["true 0,length", "true 0", "false 0,length"],
  "`ownKeys` includes non-enumerable `length`.",
  { code: 'console.log(Reflect.has({ a: 1 }, "a"), Reflect.ownKeys([1]).join());', prints: "true 0,length" },
);

q = lesson("metaprogramming/well-known-symbols");
q.s(
  3,
  "What does this print?",
  ["string default", "string string", "default default"],
  "Template literals hint string; `+` hints default.",
  {
    code: 'const o = { [Symbol.toPrimitive]: (hint) => hint };\nconsole.log(`${o}`, o + "");',
    prints: "string default",
  },
);
q.s(3, "What does this print?", ["x", "[object Object]", "1"], "The symbol makes `concat` spread the object.", {
  code: 'class L { [Symbol.isConcatSpreadable] = true; length = 1; 0 = "x"; }\nconsole.log([].concat(new L()).join());',
  prints: "x",
});

q = lesson("functional-and-patterns/functional-programming");
q.s(2, "What does this print?", ["3 2", "3 3", "2 2"], "Copying keeps the original intact.", {
  code: "const list = Object.freeze([1, 2]);\nconsole.log([...list, 3].length, list.length);",
  prints: "3 2",
});
q.s(3, "What does this print?", ["xba", "xab", "abx"], "`g` runs first.", {
  code: 'const compose = (f, g) => (x) => f(g(x));\nconsole.log(compose((s) => s + "a", (s) => s + "b")("x"));',
  prints: "xba",
});

q = lesson("functional-and-patterns/debounce-and-throttle");
q.s(3, "What does this print?", ["1", "2", "1\n2"], "Calls inside the window are dropped.", {
  code: "const throttle = (f) => { let locked = false; return (x) => { if (locked) return; locked = true; f(x); setTimeout(() => (locked = false), 5); }; };\nconst log = throttle(console.log);\nlog(1);\nlog(2);",
  prints: "1",
});
q.s(2, "What does this print?", ["c", "a", "a\nb\nc"], "Only the last scheduled timer survives.", {
  code: 'let id;\nconst later = (x) => { clearTimeout(id); id = setTimeout(() => console.log(x), 1); };\nlater("a");\nlater("b");\nlater("c");',
  prints: "c",
});

q = lesson("functional-and-patterns/design-patterns");
q.s(2, "What does this print?", ["true", "false", "undefined"], "The instance is created once.", {
  code: "class S { static #i; static get() { return (S.#i ??= new S()); } }\nconsole.log(S.get() === S.get());",
  prints: "true",
});
q.s(2, "What does this print?", ["#", "o", "undefined"], "A factory picks what to build.", {
  code: 'const make = (type) => ({ circle: () => "o", square: () => "#" })[type]();\nconsole.log(make("square"));',
  prints: "#",
});

q = lesson("memory/memory-management-and-leaks");
q.s(2, "What does this print?", ["1", "null", "undefined"], "The array still references the object.", {
  code: "let a = { big: 1 };\nconst keep = [a];\na = null;\nconsole.log(keep[0].big);",
  prints: "1",
});
q.s(3, "What does this print?", ["1", "0", "null"], "A Map holds its keys strongly.", {
  code: "const m = new Map();\nlet k = {};\nm.set(k, 1);\nk = null;\nconsole.log(m.size);",
  prints: "1",
});

q = lesson("memory/weak-ref-and-finalization-registry");
q.s(3, "What does this print?", ["true", "false", "undefined"], "While `o` is reachable, `deref` returns it.", {
  code: "const o = { v: 1 };\nconst r = new WeakRef(o);\nconsole.log(r.deref() === o);",
  prints: "true",
});
q.s(3, "What does this print?", ["true false", "true true", "false false"], "Membership is by identity.", {
  code: "const w = new WeakSet();\nconst o = {};\nw.add(o);\nconsole.log(w.has(o), w.has({}));",
  prints: "true false",
});

q = lesson("from-scratch/polyfills-from-scratch");
q.s(2, "What does this print?", ["0", "30", "1"], "Built-in methods are non-enumerable, as polyfills should be.", {
  code: "console.log(Object.keys(Array.prototype).length);",
  prints: "0",
});
q.s(3, "What does this print?", ["0,6", "5,12", "5,6"], "The index is passed as the second argument.", {
  code: "const map = (l, f) => l.reduce((out, x, i) => [...out, f(x, i)], []);\nconsole.log(map([5, 6], (x, i) => x * i).join());",
  prints: "0,6",
});

q = lesson("interview-gotchas/closures-and-scope");
q.s(3, "What does this print?", ["3", "0", "1"], "There is a single `i` shared by all.", {
  code: "const fns = [];\nlet i = 0;\nwhile (i < 3) fns.push(() => i), i++;\nconsole.log(fns[0]());",
  prints: "3",
});
q.s(3, "What does this print?", ["2", "1", "undefined"], "Both closures see the same variable.", {
  code: "function f() {\n  let x = 1;\n  return [() => x, () => ++x];\n}\nconst [get, inc] = f();\ninc();\nconsole.log(get());",
  prints: "2",
});

q = lesson("interview-gotchas/prototypes-and-objects");
q.s(3, "What does this print?", ["function null", "object null", "function undefined"], "The chain ends at null.", {
  code: "console.log(typeof Function.prototype, Object.getPrototypeOf(Object.prototype));",
  prints: "function null",
});
q.s(3, "What does this print?", ["1 2 n", "1 2 n,m", "1 undefined n"], "`__proto__` in a literal sets the prototype.", {
  code: "const a = { n: 1 };\nconst b = { ...a, __proto__: { m: 2 } };\nconsole.log(b.n, b.m, Object.keys(b).join());",
  prints: "1 2 n",
});

q = lesson("interview-gotchas/async-and-promises");
q.s(3, "What does this print?", ["1\n2\n3", "1\n3\n2", "1\n2"], "`resolve` does not stop the executor.", {
  code: "new Promise((res) => {\n  console.log(1);\n  res();\n  console.log(2);\n}).then(() => console.log(3));",
  prints: "1\n2\n3",
});
q.s(3, "What does this print?", ["c\nt", "c", "t"], "The chain continues after a handled error.", {
  code: 'Promise.resolve()\n  .then(() => { throw new Error("x"); })\n  .catch(() => console.log("c"))\n  .then(() => console.log("t"));',
  prints: "c\nt",
});

q = lesson("interview-gotchas/functions-and-context");
q.s(3, "What does this print?", ["undefined", "1", "null"], "`g` is a plain call, not a method call.", {
  code: "const o = {\n  x: 1,\n  f() {\n    function g() { return this?.x; }\n    return g();\n  },\n};\nconsole.log(o.f());",
  prints: "undefined",
});
q.s(3, "What does this print?", ["1", "2", "undefined"], "Only the first `bind` counts.", {
  code: "function f() { return this.v; }\nconst b = f.bind({ v: 1 }).bind({ v: 2 });\nconsole.log(b());",
  prints: "1",
});

q = lesson("interview-gotchas/data-structures-and-concepts");
q.s(
  2,
  "What does this print?",
  ["true 3,2,1", "false 1,2,3", "false 3,2,1"],
  "`reverse` mutates and returns the same array.",
  { code: "const a = [1, 2, 3];\nconst b = a.reverse();\nconsole.log(a === b, a.join());", prints: "true 3,2,1" },
);
q.s(3, "What does this print?", ["true object true", "false array true", "true array true"], "Arrays are objects.", {
  code: "console.log([] instanceof Object, typeof [], Array.isArray([]));",
  prints: "true object true",
});
