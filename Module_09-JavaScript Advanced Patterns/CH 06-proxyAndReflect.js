/*
 * ============================================================
 *  CH 06 - Proxy & Reflect (Metaprogramming)
 * ============================================================
 *
 *  THEORY:
 *  -------
 *  A PROXY wraps a target object and intercepts fundamental operations
 *  through "TRAPS" defined in a handler object:
 *       const proxy = new Proxy(target, handler)
 *
 *  REFLECT is a built-in namespace with one method per trap that
 *  performs the DEFAULT behaviour. Inside traps, call Reflect.x(...) to
 *  forward the operation correctly (it handles receivers/getters right).
 *
 *  COMMON TRAPS:
 *  ┌──────────────────────────┬───────────────────────────────────────┐
 *  │ get(t, key, receiver)    │ proxy.key, proxy[key]                 │
 *  │ set(t, key, val, recv)   │ proxy.key = val  (return true/false)  │
 *  │ has(t, key)              │ key in proxy                          │
 *  │ deleteProperty(t, key)   │ delete proxy.key                      │
 *  │ ownKeys(t)               │ Object.keys, for...in, Reflect.ownKeys│
 *  │ apply(t, thisArg, args)  │ proxy(...args)   (function targets)   │
 *  │ construct(t, args)       │ new proxy(...args)                    │
 *  │ defineProperty, getOwnPropertyDescriptor, getPrototypeOf ...     │
 *  └──────────────────────────┴───────────────────────────────────────┘
 *
 *  REAL-WORLD USES:
 *   - Reactivity systems (Vue 3, MobX, Valtio) track get/set
 *   - Validation, default values, negative array indices
 *   - Logging / tracing / access control
 *   - ORMs & API clients with "magic" methods (api.users.get())
 *
 *  KEY POINTS:
 *  -----------
 *  - Proxies have overhead — avoid in hot loops.
 *  - The `set` trap must return true, or it throws in strict mode.
 *  - Built-ins with internal slots (Map, Date, #private) need methods
 *    bound to the TARGET, or calls on the proxy fail.
 * ============================================================
 */

"use strict";

// ─── 1. A LOGGING PROXY ──────────────────────────────────────

const user = { name: "Noor", age: 30 };
const logged = new Proxy(user, {
  get(target, key, receiver) {
    console.log(`GET ${String(key)}`);
    return Reflect.get(target, key, receiver);
  },
  set(target, key, value, receiver) {
    console.log(`SET ${String(key)} = ${value}`);
    return Reflect.set(target, key, value, receiver);
  },
});
logged.age = 31;           // Output: SET age = 31
console.log(logged.name);  // Output: GET name / Noor
console.log(user.age);     // Output: 31 (target was modified)

// ─── 2. VALIDATION ───────────────────────────────────────────

function createValidated(schema) {
  return new Proxy({}, {
    set(target, key, value) {
      const validator = schema[key];
      if (!validator) throw new TypeError(`Unknown field "${key}"`);
      if (!validator(value)) throw new TypeError(`Invalid value for "${key}": ${value}`);
      target[key] = value;
      return true;
    },
  });
}
const product = createValidated({
  price: (v) => typeof v === "number" && v >= 0,
  title: (v) => typeof v === "string" && v.length > 0,
});
product.price = 99;
for (const attempt of [() => (product.price = -5), () => (product.color = "red")]) {
  try {
    attempt();
  } catch (e) {
    console.log(e.message);
  }
}
// Output: Invalid value for "price": -5
//         Unknown field "color"

// ─── 3. DEFAULT VALUES & NEGATIVE INDICES ────────────────────

const withDefault = (obj, fallback) =>
  new Proxy(obj, { get: (t, k) => (k in t ? t[k] : fallback) });
const counts = withDefault({}, 0);
counts.apples++;
console.log(counts.apples, counts.pears); // Output: 1 0

const pythonic = (arr) =>
  new Proxy(arr, {
    get(t, k, r) {
      const i = typeof k === "string" && /^-\d+$/.test(k) ? t.length + Number(k) : k;
      return Reflect.get(t, i, r);
    },
  });
const letters = pythonic(["a", "b", "c"]);
console.log(letters[-1], letters[0], letters.length); // Output: c a 3

// ─── 4. HIDING PRIVATE FIELDS ────────────────────────────────

const hidePrivate = (obj) =>
  new Proxy(obj, {
    has: (t, k) => !String(k).startsWith("_") && k in t,
    ownKeys: (t) => Reflect.ownKeys(t).filter((k) => !String(k).startsWith("_")),
    get: (t, k, r) => (String(k).startsWith("_") ? undefined : Reflect.get(t, k, r)),
  });
const account = hidePrivate({ id: 1, _secret: "token" });
console.log(Object.keys(account), "_secret" in account, account._secret); // Output: [ 'id' ] false undefined

// ─── 5. READ-ONLY VIEW ───────────────────────────────────────

const readOnly = (obj) =>
  new Proxy(obj, {
    set() { throw new TypeError("read-only"); },
    deleteProperty() { throw new TypeError("read-only"); },
    get: (t, k, r) => {
      const v = Reflect.get(t, k, r);
      return typeof v === "object" && v !== null ? readOnly(v) : v; // deep
    },
  });
const cfg = readOnly({ db: { host: "localhost" } });
try {
  cfg.db.host = "evil";
} catch (e) {
  console.log(e.message); // Output: read-only
}

// ─── 6. FUNCTION PROXIES: apply & construct ──────────────────

const timed = (fn) =>
  new Proxy(fn, {
    apply(target, thisArg, args) {
      const result = Reflect.apply(target, thisArg, args);
      console.log(`${target.name}(${args.join(", ")}) = ${result}`);
      return result;
    },
  });
const add = timed(function add(a, b) { return a + b; });
add(2, 3); // Output: add(2, 3) = 5

class Service {}
const Singleton = new Proxy(Service, {
  instance: null,
  construct(target, args) {
    return (this.instance ??= Reflect.construct(target, args));
  },
});
console.log(new Singleton() === new Singleton()); // Output: true

// ─── 7. MINI REACTIVITY SYSTEM (Vue-style) ───────────────────

function reactive(obj, onChange) {
  return new Proxy(obj, {
    set(t, k, v, r) {
      const old = t[k];
      const ok = Reflect.set(t, k, v, r);
      if (old !== v) onChange(k, old, v);
      return ok;
    },
  });
}
const state = reactive({ count: 0 }, (k, o, n) => console.log(`render: ${k} ${o} → ${n}`));
state.count++;     // Output: render: count 0 → 1
state.count = 1;   // (no render — value unchanged)

// ─── 8. MAGIC API CLIENT ─────────────────────────────────────

const api = new Proxy({}, {
  get: (_, resource) => new Proxy({}, {
    get: (_, method) => (...args) => `${String(method).toUpperCase()} /${String(resource)}${args.length ? "/" + args.join("/") : ""}`,
  }),
});
console.log(api.users.get(42));     // Output: GET /users/42
console.log(api.orders.delete(7));  // Output: DELETE /orders/7

// ─── 9. REFLECT ON ITS OWN ───────────────────────────────────

const obj = { a: 1 };
console.log(Reflect.has(obj, "a"));                         // Output: true
console.log(Reflect.ownKeys({ x: 1, [Symbol("s")]: 2 }));   // Output: [ 'x', Symbol(s) ]
console.log(Reflect.defineProperty(Object.freeze({}), "x", { value: 1 })); // Output: false (no throw)
console.log(Reflect.apply(Math.max, null, [1, 5, 3]));      // Output: 5

// ─── 10. GOTCHA: BUILT-INS WITH INTERNAL SLOTS ───────────────

const map = new Map([["k", "v"]]);
const badProxy = new Proxy(map, {});
try {
  badProxy.get("k");
} catch (e) {
  console.log(e.constructor.name); // Output: TypeError (Map method called on the proxy)
}
const goodProxy = new Proxy(map, {
  get(t, k) {
    const v = Reflect.get(t, k, t); // receiver = target for getters like size
    return typeof v === "function" ? v.bind(t) : v;
  },
});
console.log(goodProxy.get("k"), goodProxy.size); // Output: v 1

// ─── 11. REVOCABLE PROXIES ───────────────────────────────────

const { proxy, revoke } = Proxy.revocable({ secret: 42 }, {});
console.log(proxy.secret); // Output: 42
revoke();                  // e.g. a temporary access grant expires
try {
  proxy.secret;
} catch (e) {
  console.log(e.constructor.name); // Output: TypeError
}
