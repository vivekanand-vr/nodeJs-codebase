import type { Challenge } from "../../../src/lib/content/challenge-types.ts";
import { c, js } from "../define.ts";

export const underTheHood: Record<string, Challenge[]> = {
  "this-and-context/this-keyword": [
    c(
      "easy",
      "method",
      "Fix the method",
      "`greet` is an arrow function, so `this` is not the user. Fix it.",
      js`const user = {
  name: "Ann",
  greet: () => "Hi " + this?.name,
};`,
      [
        ["greets by name", 'assert.equal(user.greet(), "Hi Ann")'],
        ["follows the receiver", 'assert.equal(user.greet.call({ name: "Bo" }), "Hi Bo")'],
      ],
      ["Method shorthand `greet() {}` has its own `this`."],
      js`const user = {
  name: "Ann",
  greet() {
    return "Hi " + this.name;
  },
};`,
    ),
    c(
      "medium",
      "keep-this",
      "Keep this in a callback",
      "`counter.later()` should increment `count` from inside a timer and resolve with the new value.",
      js`const counter = {
  count: 0,
  later() {
    return new Promise(function (resolve) {
      setTimeout(function () {
        this.count++;
        resolve(this.count);
      }, 1);
    });
  },
};`,
      [["increments the counter", "assert.equal(await counter.later(), 1); assert.equal(counter.count, 1)"]],
      ["Arrow functions keep the surrounding `this`."],
      js`const counter = {
  count: 0,
  later() {
    return new Promise((resolve) => {
      setTimeout(() => {
        this.count++;
        resolve(this.count);
      }, 1);
    });
  },
};`,
    ),
    c(
      "hard",
      "chain",
      "Chainable calculator",
      "Write `calc` with `add(n)`, `times(n)` and `value()`, where `add` and `times` return the object so calls chain. `reset()` sets it back to 0.",
      js`const calc = {
  total: 0,
  // your code
};`,
      [
        ["chains", "assert.equal(calc.reset().add(2).times(5).add(1).value(), 11)"],
        ["resets", "assert.equal(calc.reset().value(), 0)"],
      ],
      ["Each method ends with `return this`."],
      js`const calc = {
  total: 0,
  add(n) {
    this.total += n;
    return this;
  },
  times(n) {
    this.total *= n;
    return this;
  },
  reset() {
    this.total = 0;
    return this;
  },
  value() {
    return this.total;
  },
};`,
    ),
  ],
  "objects-and-prototypes/prototype-chain": [
    c(
      "easy",
      "inherit",
      "Inherit with Object.create",
      "Write `makeDog(name)`: an object whose prototype is `animal`, with its own `name`.",
      js`const animal = {
  speak() {
    return this.name + " makes a sound";
  },
};

function makeDog(name) {
  // your code
}`,
      [
        ["inherits speak", 'assert.equal(makeDog("Rex").speak(), "Rex makes a sound")'],
        ["uses the prototype", 'assert.equal(Object.getPrototypeOf(makeDog("a")), animal)'],
      ],
      ["`Object.create(animal)`, then set `name`."],
      js`const animal = {
  speak() {
    return this.name + " makes a sound";
  },
};

function makeDog(name) {
  const dog = Object.create(animal);
  dog.name = name;
  return dog;
}`,
    ),
    c(
      "medium",
      "chain-list",
      "Walk the chain",
      "Write `chain(obj)` returning the array of prototypes above `obj`, nearest first, ending before `null`.",
      js`function chain(obj) {
  // your code
}`,
      [
        ["an array", "assert.deepEqual(chain([]), [Array.prototype, Object.prototype])"],
        ["a null prototype", "assert.deepEqual(chain(Object.create(null)), [])"],
      ],
      ["Loop with `Object.getPrototypeOf` until it returns `null`."],
      js`function chain(obj) {
  const out = [];
  for (let p = Object.getPrototypeOf(obj); p !== null; p = Object.getPrototypeOf(p)) out.push(p);
  return out;
}`,
    ),
    c(
      "hard",
      "instance-of",
      "Write instanceof",
      "Write `isInstance(value, Ctor)` without using `instanceof`.",
      js`function isInstance(value, Ctor) {
  // your code
}`,
      [
        [
          "direct and inherited",
          "class A {} class B extends A {} assert.equal(isInstance(new B(), B), true); assert.equal(isInstance(new B(), A), true)",
        ],
        ["unrelated", "assert.equal(isInstance({}, Array), false)"],
        ["primitives", 'assert.equal(isInstance("a", String), false); assert.equal(isInstance(null, Object), false)'],
      ],
      ["Look for `Ctor.prototype` along the chain.", "Primitives are never instances."],
      js`function isInstance(value, Ctor) {
  if (value === null || (typeof value !== "object" && typeof value !== "function")) return false;
  for (let p = Object.getPrototypeOf(value); p !== null; p = Object.getPrototypeOf(p)) {
    if (p === Ctor.prototype) return true;
  }
  return false;
}`,
    ),
  ],
  "objects-and-prototypes/constructor-functions-and-new": [
    c(
      "easy",
      "constructor",
      "A constructor",
      "Write a constructor `Point(x, y)` with a `length()` method on the prototype.",
      js`function Point(x, y) {
  // your code
}`,
      [
        ["computes length", "assert.equal(new Point(3, 4).length(), 5)"],
        ["method is shared", 'assert.ok(Object.hasOwn(Point.prototype, "length"))'],
      ],
      ["Assign to `this`, then add to `Point.prototype`."],
      js`function Point(x, y) {
  this.x = x;
  this.y = y;
}
Point.prototype.length = function () {
  return Math.hypot(this.x, this.y);
};`,
    ),
    c(
      "medium",
      "without-new",
      "Work without new",
      "Make `User(name)` return an instance whether or not it is called with `new`.",
      js`function User(name) {
  this.name = name;
}`,
      [
        ["with new", 'assert.equal(new User("a").name, "a")'],
        ["without new", 'const u = User("b"); assert.ok(u instanceof User); assert.equal(u.name, "b")'],
      ],
      ["Check `new.target`."],
      js`function User(name) {
  if (!new.target) return new User(name);
  this.name = name;
}`,
    ),
    c(
      "hard",
      "my-new",
      "Implement new",
      "Write `myNew(Ctor, ...args)` that behaves like `new`, including a constructor that returns an object.",
      js`function myNew(Ctor, ...args) {
  // your code
}`,
      [
        [
          "creates an instance",
          "function P(n) { this.n = n; } const p = myNew(P, 1); assert.ok(p instanceof P); assert.equal(p.n, 1)",
        ],
        ["honours a returned object", "const o = {}; function F() { return o; } assert.equal(myNew(F), o)"],
        ["ignores a returned primitive", "function F() { this.a = 1; return 5; } assert.equal(myNew(F).a, 1)"],
      ],
      ["Create with `Object.create(Ctor.prototype)`, then `Ctor.apply`."],
      js`function myNew(Ctor, ...args) {
  const self = Object.create(Ctor.prototype);
  const result = Ctor.apply(self, args);
  return result !== null && (typeof result === "object" || typeof result === "function") ? result : self;
}`,
    ),
  ],
  "objects-and-prototypes/property-descriptors": [
    c(
      "easy",
      "constant",
      "A read-only property",
      "Write `addConstant(obj, key, value)`: the property is visible but cannot be changed.",
      js`function addConstant(obj, key, value) {
  obj[key] = value;
  return obj;
}`,
      [
        [
          "is set and listed",
          'const o = addConstant({}, "a", 1); assert.equal(o.a, 1); assert.deepEqual(Object.keys(o), ["a"])',
        ],
        ["cannot change", 'const o = addConstant({}, "a", 1); try { o.a = 2; } catch {} assert.equal(o.a, 1)'],
      ],
      ["`Object.defineProperty` with `writable: false, enumerable: true`."],
      js`function addConstant(obj, key, value) {
  return Object.defineProperty(obj, key, { value, enumerable: true, writable: false });
}`,
    ),
    c(
      "medium",
      "deep-freeze",
      "Deep freeze",
      "Write `deepFreeze(obj)` that freezes the object and everything inside it.",
      js`function deepFreeze(obj) {
  return Object.freeze(obj);
}`,
      [
        ["freezes nested", "const o = deepFreeze({ a: { b: [{}] } }); assert.ok(Object.isFrozen(o.a.b[0]))"],
        ["handles cycles", "const o = {}; o.self = o; deepFreeze(o); assert.ok(Object.isFrozen(o))"],
      ],
      ["Freeze first, then recurse into unfrozen object values."],
      js`function deepFreeze(obj) {
  Object.freeze(obj);
  for (const value of Object.values(obj)) {
    if (value && typeof value === "object" && !Object.isFrozen(value)) deepFreeze(value);
  }
  return obj;
}`,
    ),
    c(
      "hard",
      "computed",
      "Computed property",
      "Write `addFullName(person)` that defines a non-enumerable `fullName` accessor: reading joins `first` and `last`, writing splits them.",
      js`function addFullName(person) {
  // your code
  return person;
}`,
      [
        ["reads", 'assert.equal(addFullName({ first: "Ada", last: "L" }).fullName, "Ada L")'],
        [
          "writes",
          'const p = addFullName({ first: "a", last: "b" }); p.fullName = "Grace Hopper"; assert.equal(p.first, "Grace"); assert.equal(p.last, "Hopper")',
        ],
        [
          "is hidden from keys",
          'assert.deepEqual(Object.keys(addFullName({ first: "a", last: "b" })), ["first", "last"])',
        ],
      ],
      ["An accessor descriptor has `get` and `set`."],
      js`function addFullName(person) {
  Object.defineProperty(person, "fullName", {
    get() {
      return this.first + " " + this.last;
    },
    set(value) {
      [this.first, this.last] = value.split(" ");
    },
  });
  return person;
}`,
    ),
  ],
  "collections-and-symbols/map-set-weak-map-weak-set": [
    c(
      "easy",
      "count",
      "Count with a Map",
      "Write `tally(items)` returning a `Map` from item to count.",
      js`function tally(items) {
  // your code
}`,
      [
        ["counts", 'assert.deepEqual([...tally(["a", "b", "a"])], [["a", 2], ["b", 1]])'],
        ["keeps types apart", 'assert.equal(tally([1, "1"]).size, 2)'],
      ],
      ["`map.set(x, (map.get(x) ?? 0) + 1)`."],
      js`function tally(items) {
  const out = new Map();
  for (const item of items) out.set(item, (out.get(item) ?? 0) + 1);
  return out;
}`,
    ),
    c(
      "medium",
      "set-ops",
      "Set operations",
      "Write `intersection(a, b)` and `difference(a, b)` for arrays, returning arrays without duplicates.",
      js`function intersection(a, b) {
  // your code
}

function difference(a, b) {
  // your code
}`,
      [
        ["intersection", "assert.deepEqual(intersection([1, 2, 2, 3], [2, 3, 4]), [2, 3])"],
        ["difference", "assert.deepEqual(difference([1, 1, 2, 3], [3]), [1, 2])"],
      ],
      ["Put `b` in a `Set` and filter the unique values of `a`."],
      js`function intersection(a, b) {
  const other = new Set(b);
  return [...new Set(a)].filter((x) => other.has(x));
}

function difference(a, b) {
  const other = new Set(b);
  return [...new Set(a)].filter((x) => !other.has(x));
}`,
    ),
    c(
      "hard",
      "lru",
      "LRU cache",
      "Write `class LRU` with `constructor(limit)`, `get(key)` and `set(key, value)`. When full, the least recently used entry is removed.",
      js`class LRU {
  constructor(limit) {
    this.limit = limit;
  }
  get(key) {}
  set(key, value) {}
}`,
      [
        [
          "stores and reads",
          'const l = new LRU(2); l.set("a", 1); assert.equal(l.get("a"), 1); assert.equal(l.get("z"), undefined)',
        ],
        [
          "evicts the oldest",
          'const l = new LRU(2); l.set("a", 1); l.set("b", 2); l.get("a"); l.set("c", 3); assert.equal(l.get("b"), undefined); assert.equal(l.get("a"), 1)',
        ],
        [
          "updating refreshes",
          'const l = new LRU(2); l.set("a", 1); l.set("b", 2); l.set("a", 9); l.set("c", 3); assert.equal(l.get("a"), 9); assert.equal(l.get("b"), undefined)',
        ],
      ],
      ["A `Map` remembers insertion order: delete and re-set to mark as recent."],
      js`class LRU {
  constructor(limit) {
    this.limit = limit;
    this.map = new Map();
  }
  get(key) {
    if (!this.map.has(key)) return undefined;
    const value = this.map.get(key);
    this.set(key, value);
    return value;
  }
  set(key, value) {
    this.map.delete(key);
    this.map.set(key, value);
    if (this.map.size > this.limit) this.map.delete(this.map.keys().next().value);
  }
}`,
    ),
  ],
  "collections-and-symbols/symbols": [
    c(
      "easy",
      "hidden-id",
      "A hidden id",
      "Write `tag(obj, id)` that stores the id under the symbol `ID`, so `Object.keys` doesn't show it.",
      js`const ID = Symbol("id");

function tag(obj, id) {
  obj.id = id;
  return obj;
}`,
      [
        ["stores under the symbol", "assert.equal(tag({}, 7)[ID], 7)"],
        ["stays hidden", 'assert.deepEqual(Object.keys(tag({ a: 1 }, 7)), ["a"])'],
      ],
      ["Use bracket notation: `obj[ID]`."],
      js`const ID = Symbol("id");

function tag(obj, id) {
  obj[ID] = id;
  return obj;
}`,
    ),
    c(
      "medium",
      "all-keys",
      "Every own key",
      "Write `allKeys(obj)` returning all own keys: strings (even non-enumerable) and symbols.",
      js`function allKeys(obj) {
  return Object.keys(obj);
}`,
      [
        ["includes symbols", 'const s = Symbol("s"); assert.deepEqual(allKeys({ a: 1, [s]: 2 }), ["a", s])'],
        [
          "includes non-enumerable",
          'const o = Object.defineProperty({}, "x", { value: 1 }); assert.deepEqual(allKeys(o), ["x"])',
        ],
      ],
      ["`Reflect.ownKeys`."],
      js`function allKeys(obj) {
  return Reflect.ownKeys(obj);
}`,
    ),
    c(
      "hard",
      "enum",
      "A symbol enum",
      "Write `makeEnum(...names)`: a frozen object mapping each name to a unique symbol, with `has(value)` that is not enumerable.",
      js`function makeEnum(...names) {
  // your code
}`,
      [
        [
          "unique symbols",
          'const E = makeEnum("A", "B"); assert.equal(typeof E.A, "symbol"); assert.notEqual(E.A, E.B); assert.equal(E.A.description, "A")',
        ],
        [
          "frozen and listable",
          'const E = makeEnum("A"); assert.ok(Object.isFrozen(E)); assert.deepEqual(Object.keys(E), ["A"])',
        ],
        ["has", 'const E = makeEnum("A"); assert.equal(E.has(E.A), true); assert.equal(E.has(Symbol("A")), false)'],
      ],
      ["Define `has` with `Object.defineProperty` before freezing."],
      js`function makeEnum(...names) {
  const out = Object.fromEntries(names.map((n) => [n, Symbol(n)]));
  const values = new Set(Object.values(out));
  Object.defineProperty(out, "has", { value: (v) => values.has(v) });
  return Object.freeze(out);
}`,
    ),
  ],
  "collections-and-symbols/shallow-vs-deep-copy": [
    c(
      "easy",
      "update",
      "Update without mutating",
      "Write `rename(user, city)` that returns a new user whose `address.city` changed, leaving the original alone.",
      js`function rename(user, city) {
  user.address.city = city;
  return user;
}`,
      [
        ["returns the change", 'assert.equal(rename({ address: { city: "a" } }, "b").address.city, "b")'],
        [
          "keeps the original",
          'const u = { name: "x", address: { city: "a", zip: 1 } }; const v = rename(u, "b"); assert.equal(u.address.city, "a"); assert.equal(v.address.zip, 1); assert.equal(v.name, "x")',
        ],
      ],
      ["Spread each level on the path you change."],
      js`function rename(user, city) {
  return { ...user, address: { ...user.address, city } };
}`,
    ),
    c(
      "medium",
      "deep-clone",
      "Deep clone plain data",
      "Write `clone(value)` for primitives, arrays and plain objects, without `structuredClone` or JSON.",
      js`function clone(value) {
  return value;
}`,
      [
        [
          "copies deeply",
          "const a = { l: [{ n: 1 }] }; const b = clone(a); assert.deepEqual(b, a); assert.notEqual(b.l[0], a.l[0])",
        ],
        ["keeps undefined", 'assert.ok("u" in clone({ u: undefined }))'],
        ["primitives", "assert.equal(clone(3), 3); assert.equal(clone(null), null)"],
      ],
      ["Recurse: map arrays, rebuild objects from entries."],
      js`function clone(value) {
  if (Array.isArray(value)) return value.map(clone);
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, clone(v)]));
  }
  return value;
}`,
    ),
    c(
      "hard",
      "cycles",
      "Clone with cycles",
      "Write `clone(value)` that also handles `Date`, `Map`, `Set` and circular references.",
      js`function clone(value) {
  return JSON.parse(JSON.stringify(value));
}`,
      [
        [
          "dates and collections",
          "const a = { d: new Date(0), m: new Map([[1, { x: 1 }]]), s: new Set([1]) }; const b = clone(a); assert.ok(b.d instanceof Date); assert.notEqual(b.m.get(1), a.m.get(1)); assert.ok(b.s.has(1))",
        ],
        ["cycles", "const a = {}; a.self = a; const b = clone(a); assert.equal(b.self, b); assert.notEqual(b, a)"],
      ],
      ["Keep a `Map` from original to copy and check it first."],
      js`function clone(value, seen = new Map()) {
  if (!value || typeof value !== "object") return value;
  if (seen.has(value)) return seen.get(value);
  if (value instanceof Date) return new Date(value);
  const out = value instanceof Map ? new Map() : value instanceof Set ? new Set() : Array.isArray(value) ? [] : {};
  seen.set(value, out);
  if (value instanceof Map) for (const [k, v] of value) out.set(k, clone(v, seen));
  else if (value instanceof Set) for (const v of value) out.add(clone(v, seen));
  else for (const [k, v] of Object.entries(value)) out[k] = clone(v, seen);
  return out;
}`,
    ),
  ],
  "modules/modules-esm-vs-commonjs": [
    c(
      "easy",
      "run-module",
      "Wrap a CommonJS module",
      "Node wraps each file in a function. Write `load(factory)` that calls `factory(module, exports)` and returns `module.exports`.",
      js`function load(factory) {
  // your code
}`,
      [
        ["exports properties", "assert.deepEqual(load((module, exports) => { exports.a = 1; }), { a: 1 })"],
        ["honours reassignment", "assert.equal(load((module) => { module.exports = 5; }), 5)"],
      ],
      ["Create `module = { exports: {} }`."],
      js`function load(factory) {
  const module = { exports: {} };
  factory(module, module.exports);
  return module.exports;
}`,
    ),
    c(
      "medium",
      "require-cache",
      "Cache modules",
      "Write `makeRequire(registry)`: `require(name)` runs a module's factory once and returns the cached exports afterwards. Unknown names throw.",
      js`function makeRequire(registry) {
  return function require(name) {
    // your code
  };
}`,
      [
        [
          "runs once",
          'let n = 0; const req = makeRequire({ a: (m) => { n++; m.exports = {}; } }); assert.equal(req("a"), req("a")); assert.equal(n, 1)',
        ],
        ["unknown throws", 'assert.throws(() => makeRequire({})("x"))'],
      ],
      ["Keep a `Map` of name → module object."],
      js`function makeRequire(registry) {
  const cache = new Map();
  return function require(name) {
    if (!cache.has(name)) {
      if (!registry[name]) throw new Error("Cannot find module " + name);
      const module = { exports: {} };
      cache.set(name, module);
      registry[name](module, module.exports, require);
    }
    return cache.get(name).exports;
  };
}`,
    ),
    c(
      "hard",
      "load-order",
      "Dependency order",
      "Write `loadOrder(graph, entry)` where `graph[name]` lists dependencies. Return names in evaluation order (dependencies first, each once), surviving cycles.",
      js`function loadOrder(graph, entry) {
  // your code
}`,
      [
        [
          "dependencies first",
          'assert.deepEqual(loadOrder({ app: ["a", "b"], a: ["c"], b: ["c"], c: [] }, "app"), ["c", "a", "b", "app"])',
        ],
        ["cycles end", 'assert.deepEqual(loadOrder({ a: ["b"], b: ["a"] }, "a"), ["b", "a"])'],
      ],
      ["Depth-first search with a visited set, pushing after the children."],
      js`function loadOrder(graph, entry) {
  const seen = new Set();
  const out = [];
  const visit = (name) => {
    if (seen.has(name)) return;
    seen.add(name);
    for (const dep of graph[name]) visit(dep);
    out.push(name);
  };
  visit(entry);
  return out;
}`,
    ),
  ],
  "modules/dynamic-import-and-top-level-await": [
    c(
      "easy",
      "lazy",
      "Load once, lazily",
      "Write `lazy(load)`: the returned function calls `load()` only the first time and returns the same promise afterwards.",
      js`function lazy(load) {
  return load;
}`,
      [
        [
          "loads once",
          "let n = 0; const get = lazy(async () => ++n); assert.equal(get(), get()); assert.equal(await get(), 1); assert.equal(n, 1)",
        ],
        ["does not load early", "let n = 0; lazy(async () => ++n); assert.equal(n, 0)"],
      ],
      ["Cache the promise itself with `??=`."],
      js`function lazy(load) {
  let promise;
  return () => (promise ??= load());
}`,
    ),
    c(
      "medium",
      "retry-load",
      "Retry a failed load",
      "Like `lazy`, but if the load rejects, the next call tries again.",
      js`function lazy(load) {
  let promise;
  return () => (promise ??= load());
}`,
      [
        [
          "caches success",
          "let n = 0; const get = lazy(async () => ++n); await get(); await get(); assert.equal(n, 1)",
        ],
        [
          "retries after failure",
          'let n = 0; const get = lazy(async () => { if (++n === 1) throw new Error("x"); return "ok"; }); await assert.rejects(get()); assert.equal(await get(), "ok")',
        ],
      ],
      ["Clear the cached promise in `catch`, then rethrow."],
      js`function lazy(load) {
  let promise;
  return () =>
    (promise ??= load().catch((error) => {
      promise = undefined;
      throw error;
    }));
}`,
    ),
    c(
      "hard",
      "load-all",
      "Load plugins",
      "Write `loadPlugins(loaders)` where each loader returns a promise of a module. Resolve with `{ loaded, failed }`: the names that worked and the names that did not, in input order.",
      js`async function loadPlugins(loaders) {
  // your code
}`,
      [
        [
          "splits results",
          'const r = await loadPlugins({ a: async () => 1, b: async () => { throw 1; }, c: async () => 3 }); assert.deepEqual(r, { loaded: ["a", "c"], failed: ["b"] })',
        ],
        [
          "loads in parallel",
          "let live = 0, max = 0; const l = async () => { max = Math.max(max, ++live); await new Promise((r) => setTimeout(r, 5)); live--; }; await loadPlugins({ a: l, b: l }); assert.equal(max, 2)",
        ],
      ],
      ["`Promise.allSettled` keeps the input order."],
      js`async function loadPlugins(loaders) {
  const names = Object.keys(loaders);
  const results = await Promise.allSettled(names.map((n) => loaders[n]()));
  return {
    loaded: names.filter((n, i) => results[i].status === "fulfilled"),
    failed: names.filter((n, i) => results[i].status === "rejected"),
  };
}`,
    ),
  ],
};
