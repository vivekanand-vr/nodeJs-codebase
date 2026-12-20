/* ===================================================================
 * CH 01 — Generics Deep Dive
 * ===================================================================
 *
 * WHAT ARE GENERICS?
 *   Generics are TYPE PARAMETERS: placeholders that are filled in when a
 *   function/class/type is used. They let you write code that works for
 *   many types WITHOUT losing type information (unlike `any`).
 *
 *     function identity<T>(value: T): T   →  identity("hi") : string
 *
 * GENERIC BUILDING BLOCKS
 * ┌──────────────────────────────┬────────────────────────────────────────┐
 * │ Syntax                       │ Meaning                                │
 * ├──────────────────────────────┼────────────────────────────────────────┤
 * │ <T>                          │ declare a type parameter               │
 * │ <T extends Shape>            │ CONSTRAINT: T must be assignable to it │
 * │ <T = string>                 │ DEFAULT type                           │
 * │ <K extends keyof T>          │ K must be a key of T                   │
 * │ <const T>                    │ infer the most literal type (TS 5.0)   │
 * │ fn<number>(x)                │ explicit type argument                 │
 * └──────────────────────────────┴────────────────────────────────────────┘
 *
 * KEY CONCEPTS
 * -> Inference: TS usually infers T from the arguments — let it.
 * -> Constraints unlock property access on T (T extends { id: string }).
 * -> A type parameter should appear at least TWICE (input ↔ output
 *    relation). If it appears once, you probably don't need a generic.
 *
 * IMPORTANT NOTES
 * 1. Generics are erased at runtime — you cannot do `new T()` or
 *    `typeof T`; pass a constructor or a value instead.
 * 2. Prefer `unknown` + narrowing over `any` inside generic code.
 * =================================================================== */

// ─── 1. Generic Functions ─────────────────────────────────────────

function first<T>(items: T[]): T | undefined {
  return items[0];
}
const n = first([10, 20]);        // n: number | undefined
const s = first(["a", "b"]);      // s: string | undefined
console.log(n, s);                // Output: 10 a

// Multiple type parameters
function pair<A, B>(a: A, b: B): [A, B] {
  return [a, b];
}
const p = pair("age", 30);        // [string, number]
console.log(p);                   // Output: [ 'age', 30 ]

// ─── 2. Constraints with `extends` ────────────────────────────────

interface HasId {
  id: string;
}
function indexById<T extends HasId>(items: T[]): Record<string, T> {
  return Object.fromEntries(items.map((item) => [item.id, item])); // .id is allowed thanks to the constraint
}
const users = indexById([{ id: "u1", name: "Ana" }, { id: "u2", name: "Ben" }]);
console.log(users.u2?.name);      // Output: Ben  (name is still typed!)

function longest<T extends { length: number }>(a: T, b: T): T {
  return a.length >= b.length ? a : b;
}
console.log(longest("hello", "hi"), longest([1, 2], [1, 2, 3])); // Output: hello [ 1, 2, 3 ]
// longest(10, 20); // ❌ number has no `length`

// ─── 3. keyof Constraints — Type-Safe Property Access ─────────────

function getProp<T, K extends keyof T>(obj: T, key: K): T[K] {
  return obj[key];
}
const book = { title: "SICP", pages: 657, inStock: true };
const pages = getProp(book, "pages");     // number
const title = getProp(book, "title");     // string
console.log(pages, title);                // Output: 657 SICP
// getProp(book, "author");              // ❌ "author" is not a key of book

function pluck<T, K extends keyof T>(items: T[], key: K): T[K][] {
  return items.map((i) => i[key]);
}
console.log(pluck([book, { ...book, title: "CLRS" }], "title")); // Output: [ 'SICP', 'CLRS' ]

// ─── 4. Default Type Parameters ───────────────────────────────────

interface ApiResponse<TData = unknown, TError = string> {
  data: TData | null;
  error: TError | null;
  status: number;
}
const ok: ApiResponse<{ token: string }> = { data: { token: "abc" }, error: null, status: 200 };
const fail: ApiResponse = { data: null, error: "Not found", status: 404 };
console.log(ok.data?.token, fail.error); // Output: abc Not found

// ─── 5. Generic Interfaces & Type Aliases ─────────────────────────

interface Repository<T extends HasId> {
  findById(id: string): Promise<T | null>;
  save(entity: T): Promise<T>;
}
type Paginated<T> = { items: T[]; page: number; total: number };

class MemoryRepo<T extends HasId> implements Repository<T> {
  private store = new Map<string, T>();
  async findById(id: string) {
    return this.store.get(id) ?? null;
  }
  async save(entity: T) {
    this.store.set(entity.id, entity);
    return entity;
  }
  async list(page = 1, size = 10): Promise<Paginated<T>> {
    const all = [...this.store.values()];
    return { items: all.slice((page - 1) * size, page * size), page, total: all.length };
  }
}

// ─── 6. Generic Classes ───────────────────────────────────────────

class TypedEventEmitter<Events extends Record<string, unknown[]>> {
  private listeners: { [E in keyof Events]?: Array<(...args: Events[E]) => void> } = {};
  on<E extends keyof Events>(event: E, fn: (...args: Events[E]) => void) {
    (this.listeners[event] ??= []).push(fn);
    return this;
  }
  emit<E extends keyof Events>(event: E, ...args: Events[E]) {
    this.listeners[event]?.forEach((fn) => fn(...args));
  }
}
type ShopEvents = {
  orderPlaced: [orderId: string, total: number];
  userLoggedOut: [];
};
const bus = new TypedEventEmitter<ShopEvents>();
bus.on("orderPlaced", (id, total) => console.log(`order ${id}: ₹${total.toFixed(2)}`));
bus.emit("orderPlaced", "A-1", 499); // Output: order A-1: ₹499.00
// bus.emit("orderPlaced", "A-1");   // ❌ missing `total`
// bus.emit("signup");               // ❌ unknown event

// ─── 7. Generic Inference From Return Usage & Callbacks ───────────

function mapObject<T, U>(obj: Record<string, T>, fn: (value: T, key: string) => U): Record<string, U> {
  const out: Record<string, U> = {};
  for (const [k, v] of Object.entries(obj)) out[k] = fn(v, k);
  return out;
}
const lengths = mapObject({ a: "one", b: "three" }, (v) => v.length); // Record<string, number>
console.log(lengths); // Output: { a: 3, b: 5 }

// ─── 8. const Type Parameters (TS 5.0) ────────────────────────────

function routesLoose<T extends readonly string[]>(paths: T) {
  return paths;
}
function routesExact<const T extends readonly string[]>(paths: T) {
  return paths;
}
const loose = routesLoose(["/home", "/about"]);   // string[]
const exact = routesExact(["/home", "/about"]);   // readonly ["/home", "/about"]
type ExactRoute = (typeof exact)[number];         // "/home" | "/about"
const r: ExactRoute = "/about";
console.log(loose.length, r);                     // Output: 2 /about

// ─── 9. Passing Constructors (generics are erased at runtime) ─────

function create<T>(Ctor: new (...args: any[]) => T, ...args: unknown[]): T {
  return new Ctor(...args);
}
class Point {
  constructor(public x = 0, public y = 0) {}
}
const pt = create(Point, 3, 4); // Point
console.log(pt instanceof Point, pt.x + pt.y); // Output: true 7

// ─── 10. Generic Utility: Typed groupBy & Result ──────────────────

function groupBy<T, K extends PropertyKey>(items: readonly T[], keyFn: (item: T) => K): Partial<Record<K, T[]>> {
  const out: Partial<Record<K, T[]>> = {};
  for (const item of items) (out[keyFn(item)] ??= []).push(item);
  return out;
}
const grouped = groupBy([1, 2, 3, 4, 5], (x) => (x % 2 === 0 ? "even" : "odd")); // keys: "even" | "odd"
console.log(grouped.odd); // Output: [ 1, 3, 5 ]

type Result<T, E = Error> = { ok: true; value: T } | { ok: false; error: E };
async function safe<T>(promise: Promise<T>): Promise<Result<T>> {
  try {
    return { ok: true, value: await promise };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e : new Error(String(e)) };
  }
}
safe(Promise.resolve(42)).then((res) => {
  if (res.ok) console.log("value:", res.value + 1); // Output: value: 43  (res.value: number)
});

// ─── 11. Anti-pattern: Unnecessary Generics ───────────────────────

// ❌ T used once — adds nothing over `unknown`
function logBad<T>(value: T): void {
  console.log(value);
}
// ✅ simpler and equivalent
function logGood(value: unknown): void {
  console.log(value);
}
logBad("x"); // Output: x
logGood("y"); // Output: y

const repo = new MemoryRepo<{ id: string; email: string }>();
repo.save({ id: "1", email: "a@b.c" }).then(() => repo.list()).then((pg) => console.log(pg.total)); // Output: 1

export {};
