/*
 * ============================================================
 *  CH 13 - Referential Equality & Immutable Updates (React's Core Rule)
 * ============================================================
 *
 *  THEORY:
 *  -------
 *  React (and Redux, Zustand, memo, useEffect deps...) decides whether
 *  something CHANGED using Object.is — a REFERENCE check for objects:
 *
 *     Object.is(1, 1)               → true   (primitives: by value)
 *     Object.is({a:1}, {a:1})       → false  (two different objects)
 *     const o = {}; Object.is(o, o) → true   (same reference)
 *
 *  Consequences:
 *   - MUTATING state (state.items.push(x); setState(state)) → same
 *     reference → React thinks nothing changed → NO re-render.
 *   - Creating new objects/functions every render ({}, [], () => {})
 *     → new references → memo() children re-render, effects re-run.
 *
 *  IMMUTABLE UPDATE CHEATSHEET:
 *  ┌──────────────────────┬─────────────────────────────────────────────┐
 *  │ Add to array         │ [...arr, item]                              │
 *  │ Remove               │ arr.filter(x => x.id !== id)                │
 *  │ Update one           │ arr.map(x => x.id === id ? {...x, done} : x)│
 *  │ Sort/reverse (copy)  │ arr.toSorted() / arr.toReversed()           │
 *  │ Replace at index     │ arr.with(i, value)                          │
 *  │ Update nested object │ {...s, user: {...s.user, name}}             │
 *  │ Remove a key         │ const { [key]: _, ...rest } = obj           │
 *  └──────────────────────┴─────────────────────────────────────────────┘
 *
 *  KEY POINTS:
 *  -----------
 *  - Copy every level ON THE PATH to the change; share everything else
 *    (structural sharing — cheap and makes === checks meaningful).
 *  - Immer lets you write "mutating" code that produces immutable updates.
 *  - useMemo/useCallback exist to keep references STABLE between renders.
 * ============================================================
 */

// ─── 1. Object.is & REFERENCES ───────────────────────────────

console.log(Object.is({ a: 1 }, { a: 1 })); // Output: false
const ref = { a: 1 };
console.log(Object.is(ref, ref));           // Output: true
console.log(Object.is(NaN, NaN), NaN === NaN); // Output: true false
console.log(Object.is(0, -0), 0 === -0);    // Output: false true

// ─── 2. A MINI "useState" THAT BAILS OUT LIKE REACT ──────────

function createState(initial) {
  let state = initial;
  let renders = 0;
  return {
    get: () => state,
    set(next) {
      const value = typeof next === "function" ? next(state) : next;
      if (Object.is(value, state)) return; // React's bail-out
      state = value;
      renders++;
    },
    renders: () => renders,
  };
}

const todos = createState([{ id: 1, text: "learn closures", done: false }]);

// ❌ mutation: same reference → no re-render, UI is stale
todos.get().push({ id: 2, text: "learn React", done: false });
todos.set(todos.get());
console.log("after mutation, renders:", todos.renders()); // Output: after mutation, renders: 0

// ✅ new array → re-render
todos.set((prev) => [...prev, { id: 3, text: "ship it", done: false }]);
console.log("after immutable add, renders:", todos.renders()); // Output: after immutable add, renders: 1

// ─── 3. IMMUTABLE ARRAY UPDATES ──────────────────────────────

const list = [
  { id: 1, title: "A", done: false },
  { id: 2, title: "B", done: false },
  { id: 3, title: "C", done: true },
];
const toggled = list.map((t) => (t.id === 2 ? { ...t, done: !t.done } : t));
console.log(toggled[1].done, list[1].done);   // Output: true false   (original untouched)
console.log(toggled[0] === list[0]);          // Output: true          (unchanged items SHARED)
console.log(toggled[1] === list[1]);          // Output: false         (changed item is new)

const removed = list.filter((t) => t.id !== 1);
const sorted = list.toSorted((a, b) => b.id - a.id); // ES2023: non-mutating
const replaced = list.with(0, { ...list[0], title: "A*" });
console.log(removed.length, sorted[0].id, replaced[0].title, list[0].title); // Output: 2 3 A* A

// ─── 4. NESTED OBJECT UPDATES (structural sharing) ───────────

const state = {
  user: { name: "Ana", address: { city: "Lisbon", zip: "1000" }, prefs: { theme: "dark" } },
  cart: { items: [] },
};
const moved = {
  ...state,
  user: { ...state.user, address: { ...state.user.address, city: "Porto" } },
};
console.log(moved.user.address.city, state.user.address.city); // Output: Porto Lisbon
console.log(moved.user.prefs === state.user.prefs);           // Output: true  (untouched branch shared)
console.log(moved.cart === state.cart);                       // Output: true
console.log(moved.user === state.user);                       // Output: false (on the path → copied)

// Removing a key immutably
const { prefs: _removed, ...userWithoutPrefs } = state.user;
console.log(Object.keys(userWithoutPrefs)); // Output: [ 'name', 'address' ]

// ─── 5. A TINY IMMER-LIKE produce() ──────────────────────────

// Copy-on-write via Proxy: only the objects you touch get copied.
function produce(base, recipe) {
  const copies = new Map();
  const getCopy = (obj) => {
    if (!copies.has(obj)) copies.set(obj, Array.isArray(obj) ? [...obj] : { ...obj });
    return copies.get(obj);
  };
  const createProxy = (target, parentChain) =>
    new Proxy(target, {
      get(t, key) {
        const value = (copies.get(t) ?? t)[key];
        return value && typeof value === "object" ? createProxy(value, [...parentChain, [t, key]]) : value;
      },
      set(t, key, value) {
        getCopy(t)[key] = value;
        // mark the whole path as changed so parents point to the new copies
        let child = t;
        for (let i = parentChain.length - 1; i >= 0; i--) {
          const [parent, k] = parentChain[i];
          getCopy(parent)[k] = getCopy(child);
          child = parent;
        }
        return true;
      },
    });
  recipe(createProxy(base, []));
  return copies.get(base) ?? base;
}

const next = produce(state, (draft) => {
  draft.user.address.city = "Faro"; // looks like mutation...
});
console.log(next.user.address.city, state.user.address.city); // Output: Faro Lisbon  ...but it's immutable
console.log(next.cart === state.cart, next.user === state.user); // Output: true false
console.log(produce(state, () => {}) === state); // Output: true (no changes → same reference → no re-render)

// ─── 6. UNSTABLE REFERENCES & MEMOISATION ────────────────────

// Simulate React.memo: re-render only if props changed shallowly
const shallowEqual = (a, b) => Object.keys(a).length === Object.keys(b).length && Object.keys(a).every((k) => Object.is(a[k], b[k]));

let childRenders = 0;
const memoChild = (() => {
  let prevProps;
  return (props) => {
    if (prevProps && shallowEqual(prevProps, props)) return;
    prevProps = props;
    childRenders++;
  };
})();

// ❌ parent creates new objects/functions every render
for (let i = 0; i < 3; i++) memoChild({ style: { color: "red" }, onClick: () => {} });
console.log("unstable props → child renders:", childRenders); // Output: unstable props → child renders: 3

// ✅ stable references (what useMemo / useCallback give you)
childRenders = 0;
const style = { color: "red" };
const onClick = () => {};
for (let i = 0; i < 3; i++) memoChild({ style, onClick });
console.log("stable props → child renders:", childRenders); // Output: stable props → child renders: 1

// ─── 7. Object.freeze IN DEV TO CATCH MUTATIONS ──────────────

const deepFreeze = (o) => {
  Object.values(o).forEach((v) => v && typeof v === "object" && deepFreeze(v));
  return Object.freeze(o);
};
const frozen = deepFreeze({ settings: { volume: 5 } });
try {
  (() => {
    "use strict";
    frozen.settings.volume = 11;
  })();
} catch (e) {
  console.log("mutation caught:", e.constructor.name); // Output: mutation caught: TypeError
}
// Redux Toolkit freezes state in development for exactly this reason.
