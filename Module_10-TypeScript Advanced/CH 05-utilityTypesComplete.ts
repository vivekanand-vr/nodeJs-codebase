/* ===================================================================
 * CH 05 — Utility Types: The Complete Toolkit
 * ===================================================================
 *
 * OBJECT SHAPING
 * ┌──────────────────────┬──────────────────────────────────────────────┐
 * │ Partial<T>           │ all props optional         (PATCH payloads)  │
 * │ Required<T>          │ all props required                           │
 * │ Readonly<T>          │ all props readonly         (frozen config)   │
 * │ Pick<T, K>           │ keep only K                (DTOs, views)     │
 * │ Omit<T, K>           │ drop K                     (hide password)   │
 * │ Record<K, V>         │ object with keys K, values V (lookup tables) │
 * └──────────────────────┴──────────────────────────────────────────────┘
 *
 * UNION FILTERING
 * ┌──────────────────────┬──────────────────────────────────────────────┐
 * │ Exclude<U, X>        │ remove members assignable to X               │
 * │ Extract<U, X>        │ keep members assignable to X                 │
 * │ NonNullable<T>       │ remove null | undefined                      │
 * └──────────────────────┴──────────────────────────────────────────────┘
 *
 * FUNCTIONS & CLASSES
 * ┌──────────────────────┬──────────────────────────────────────────────┐
 * │ ReturnType<F>        │ return type of a function type               │
 * │ Parameters<F>        │ parameter tuple                              │
 * │ ConstructorParameters<C> │ constructor parameter tuple              │
 * │ InstanceType<C>      │ instance type of a class constructor         │
 * │ ThisParameterType<F> │ the `this` parameter's type                  │
 * │ OmitThisParameter<F> │ function type without `this`                 │
 * │ Awaited<T>           │ recursively unwrap promises                  │
 * │ NoInfer<T>           │ block inference from this position (TS 5.4)  │
 * └──────────────────────┴──────────────────────────────────────────────┘
 *
 * IMPORTANT NOTES
 * 1. Omit<T, K> does NOT check that K exists in T — typos slip through.
 *    A stricter version: type StrictOmit<T, K extends keyof T> = Omit<T, K>
 * 2. Partial/Readonly are SHALLOW — write DeepPartial/DeepReadonly for nesting.
 * 3. Omit on a UNION does not distribute — use a distributive version.
 * =================================================================== */

type Equal<X, Y> = (<T>() => T extends X ? 1 : 2) extends <T>() => T extends Y ? 1 : 2 ? true : false;
type Expect<T extends true> = T;

interface User {
  id: string;
  email: string;
  passwordHash: string;
  name: string;
  role: "admin" | "member";
  createdAt: Date;
}

// ─── 1. Partial — PATCH updates ───────────────────────────────────

function updateUser(user: User, patch: Partial<Omit<User, "id" | "createdAt">>): User {
  return { ...user, ...patch };
}
const u: User = { id: "1", email: "a@x.com", passwordHash: "h", name: "Ana", role: "member", createdAt: new Date(0) };
console.log(updateUser(u, { role: "admin" }).role); // Output: admin

// ─── 2. Pick / Omit — Public DTOs ─────────────────────────────────

type PublicUser = Omit<User, "passwordHash">;
type UserCard = Pick<User, "id" | "name">;
const toPublic = ({ passwordHash, ...rest }: User): PublicUser => rest;
console.log("passwordHash" in toPublic(u)); // Output: false

type StrictOmit<T, K extends keyof T> = Omit<T, K>;
// type Oops = StrictOmit<User, "pasword">; // ❌ typo caught; plain Omit would accept it
const card: UserCard = { id: "1", name: "Ana" };

// ─── 3. Readonly & Record ─────────────────────────────────────────

const LIMITS: Readonly<Record<User["role"], number>> = { admin: 1000, member: 10 };
// LIMITS.admin = 5; // ❌ readonly
console.log(LIMITS[u.role], card.name); // Output: 10 Ana

type Permission = "read" | "write" | "delete";
const rolePermissions: Record<User["role"], Permission[]> = {
  admin: ["read", "write", "delete"],
  member: ["read"],
};
console.log(rolePermissions.admin.length); // Output: 3

// ─── 4. Exclude / Extract / NonNullable ───────────────────────────

type Event =
  | { type: "click"; x: number }
  | { type: "keypress"; key: string }
  | { type: "scroll"; y: number };
type PointerEvent = Extract<Event, { type: "click" | "scroll" }>;
type NonScroll = Exclude<Event, { type: "scroll" }>;
type _a1 = Expect<Equal<NonScroll["type"], "click" | "keypress">>;
type _a2 = Expect<Equal<PointerEvent["type"], "click" | "scroll">>;

type MaybeEmail = string | null | undefined;
type _a3 = Expect<Equal<NonNullable<MaybeEmail>, string>>;
const present = <T,>(v: T): v is NonNullable<T> => v != null;
console.log(["a", null, "b", undefined].filter(present)); // Output: [ 'a', 'b' ]  (typed string[])

// ─── 5. Function Utilities ────────────────────────────────────────

async function fetchOrders(userId: string, opts: { limit: number; status?: "open" | "closed" }) {
  return [{ id: "o1", userId, total: 99, status: opts.status ?? "open" }];
}
type FetchOrdersArgs = Parameters<typeof fetchOrders>;        // [userId: string, opts: {...}]
type OrdersPromise = ReturnType<typeof fetchOrders>;          // Promise<{...}[]>
type Order = Awaited<OrdersPromise>[number];                  // { id: string; ... }
type _b1 = Expect<Equal<FetchOrdersArgs[0], string>>;
const sample: Order = { id: "o2", userId: "1", total: 10, status: "closed" };
console.log(sample.status); // Output: closed

// Wrap any async function with logging while keeping its exact types
function withTiming<F extends (...args: any[]) => Promise<any>>(fn: F) {
  return async (...args: Parameters<F>): Promise<Awaited<ReturnType<F>>> => {
    const start = Date.now();
    try {
      return await fn(...args);
    } finally {
      console.log(`${fn.name} finished (${Date.now() - start >= 0 ? "timed" : "?"})`);
    }
  };
}
const timedFetch = withTiming(fetchOrders);
timedFetch("u1", { limit: 5 }).then((orders) => console.log(orders[0]?.total)); // Output: fetchOrders finished (timed) / 99

// ─── 6. Class Utilities ───────────────────────────────────────────

class HttpClient {
  constructor(public baseUrl: string, public timeoutMs = 5000) {}
}
type ClientArgs = ConstructorParameters<typeof HttpClient>;  // [baseUrl: string, timeoutMs?: number]
type Client = InstanceType<typeof HttpClient>;               // HttpClient
type _c1 = Expect<Equal<ClientArgs, [baseUrl: string, timeoutMs?: number]>>;

function factory<C extends new (...args: any[]) => any>(Ctor: C, ...args: ConstructorParameters<C>): InstanceType<C> {
  return new Ctor(...args);
}
const client: Client = factory(HttpClient, "https://api.example.com");
console.log(client.timeoutMs); // Output: 5000

// ─── 7. this-parameter Utilities ──────────────────────────────────

function greet(this: { name: string }, greeting: string) {
  return `${greeting}, ${this.name}`;
}
type GreetThis = ThisParameterType<typeof greet>;      // { name: string }
const bound: OmitThisParameter<typeof greet> = greet.bind({ name: "Kai" });
const ctx: GreetThis = { name: "x" };
console.log(bound("Hi"), ctx.name); // Output: Hi, Kai x

// ─── 8. NoInfer (TS 5.4) ──────────────────────────────────────────

function createFSM<S extends string>(states: S[], initial: NoInfer<S>) {
  return { states, current: initial };
}
const fsm = createFSM(["idle", "loading", "done"], "idle");
// createFSM(["idle", "loading"], "finished"); // ❌ without NoInfer, "finished" would widen S
console.log(fsm.current); // Output: idle

// ─── 9. Deep Variants (custom) ────────────────────────────────────

type DeepPartial<T> = T extends (...args: any[]) => any
  ? T
  : T extends object
    ? { [K in keyof T]?: DeepPartial<T[K]> }
    : T;
type DeepReadonly<T> = T extends (...args: any[]) => any
  ? T
  : T extends object
    ? { readonly [K in keyof T]: DeepReadonly<T[K]> }
    : T;

interface AppConfig {
  server: { port: number; cors: { origins: string[] } };
  db: { url: string };
}
const override: DeepPartial<AppConfig> = { server: { cors: { origins: ["https://app.dev"] } } };
const frozen: DeepReadonly<AppConfig> = { server: { port: 80, cors: { origins: [] } }, db: { url: "x" } };
// frozen.server.cors.origins = []; // ❌ readonly all the way down
console.log(override.server?.cors?.origins?.[0], frozen.server.port); // Output: https://app.dev 80

// ─── 10. Distributive Omit for Unions ─────────────────────────────

type Shape = { kind: "circle"; r: number; id: string } | { kind: "rect"; w: number; h: number; id: string };
type BrokenOmit = Omit<Shape, "id">;                 // collapses to common keys: { kind }
type DistributiveOmit<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never;
type NewShape = DistributiveOmit<Shape, "id">;       // keeps each variant's fields
type _d1 = Expect<Equal<keyof BrokenOmit, "kind">>;
const ns: NewShape = { kind: "rect", w: 2, h: 3 };
console.log(ns.kind); // Output: rect

export {};
