/* ===================================================================
 * CH 02 — Type Operators: keyof, typeof & Indexed Access Types
 * ===================================================================
 *
 * TYPE OPERATORS LET YOU DERIVE TYPES FROM OTHER TYPES/VALUES
 * ┌───────────────────────┬────────────────────────────────────────────┐
 * │ Operator              │ Result                                     │
 * ├───────────────────────┼────────────────────────────────────────────┤
 * │ keyof T               │ union of T's property names                │
 * │ typeof value          │ the TYPE of a runtime value (type position)│
 * │ T["key"]              │ type of one property (indexed access)      │
 * │ T["a" | "b"]          │ union of those properties' types           │
 * │ T[keyof T]            │ union of ALL property value types          │
 * │ Arr[number]           │ element type of an array/tuple             │
 * │ Tuple[0], Tuple["length"] │ specific element / length literal      │
 * └───────────────────────┴────────────────────────────────────────────┘
 *
 * KEY CONCEPTS
 * -> "Single source of truth": define a value once (e.g. a config object
 *    or a const array) and DERIVE types from it with typeof + keyof.
 * -> `as const` makes literals readonly & narrow so derived types are exact.
 * -> typeof in a TYPE position is TypeScript's; typeof in an EXPRESSION is
 *    JavaScript's runtime operator ("string", "object", ...).
 *
 * IMPORTANT NOTES
 * 1. keyof of a type with an index signature [k: string] is string | number
 *    (numeric keys are allowed for string indexers).
 * 2. keyof any === string | number | symbol (=== PropertyKey).
 * =================================================================== */

// Tiny type-test helpers: the file fails to compile if a claim is wrong.
type Equal<X, Y> = (<T>() => T extends X ? 1 : 2) extends <T>() => T extends Y ? 1 : 2 ? true : false;
type Expect<T extends true> = T;

// ─── 1. keyof ─────────────────────────────────────────────────────

interface User {
  id: number;
  name: string;
  email: string;
  isAdmin: boolean;
}
type UserKey = keyof User; // "id" | "name" | "email" | "isAdmin"
type _t1 = Expect<Equal<UserKey, "id" | "name" | "email" | "isAdmin">>;

function sortBy<T>(items: T[], key: keyof T): T[] {
  return [...items].sort((a, b) => (a[key] > b[key] ? 1 : a[key] < b[key] ? -1 : 0));
}
const people: User[] = [
  { id: 2, name: "Zoe", email: "z@x", isAdmin: false },
  { id: 1, name: "Amy", email: "a@x", isAdmin: true },
];
console.log(sortBy(people, "name").map((u) => u.name)); // Output: [ 'Amy', 'Zoe' ]

type Dict = { [key: string]: number };
type _t2 = Expect<Equal<keyof Dict, string | number>>;

// ─── 2. typeof (type position) ────────────────────────────────────

const defaultConfig = {
  port: 3000,
  host: "localhost",
  db: { pool: 10, ssl: false },
};
type Config = typeof defaultConfig; // { port: number; host: string; db: { pool: number; ssl: boolean } }

function loadConfig(overrides: Partial<Config>): Config {
  return { ...defaultConfig, ...overrides };
}
console.log(loadConfig({ port: 8080 }).port); // Output: 8080

// typeof a function → its signature; combine with utility types
function createUser(name: string, age: number) {
  return { id: Math.floor(Math.random() * 1000), name, age, createdAt: new Date(0) };
}
type CreatedUser = ReturnType<typeof createUser>;
type CreateUserArgs = Parameters<typeof createUser>;
type _t3 = Expect<Equal<CreateUserArgs, [name: string, age: number]>>;
const cu: CreatedUser = createUser("Ira", 29);
console.log(cu.name, cu.createdAt.toISOString()); // Output: Ira 1970-01-01T00:00:00.000Z

// ─── 3. keyof typeof — Keys of a Value ────────────────────────────

const httpStatus = {
  OK: 200,
  CREATED: 201,
  NOT_FOUND: 404,
} as const;
type StatusName = keyof typeof httpStatus;          // "OK" | "CREATED" | "NOT_FOUND"
type StatusCode = (typeof httpStatus)[StatusName];  // 200 | 201 | 404
type _t4 = Expect<Equal<StatusCode, 200 | 201 | 404>>;

function statusOf(name: StatusName): StatusCode {
  return httpStatus[name];
}
console.log(statusOf("NOT_FOUND")); // Output: 404

// ─── 4. Indexed Access Types ──────────────────────────────────────

type UserEmail = User["email"];                 // string
type IdOrAdmin = User["id" | "isAdmin"];        // number | boolean
type AnyUserValue = User[keyof User];           // number | string | boolean
type _t5 = Expect<Equal<IdOrAdmin, number | boolean>>;
type _t6 = Expect<Equal<AnyUserValue, string | number | boolean>>;
const email: UserEmail = "x@y.z";

// Deep access
type DbConfig = Config["db"];
type PoolSize = Config["db"]["pool"];
type _t7 = Expect<Equal<PoolSize, number>>;

// ─── 5. Element Types of Arrays & Tuples ──────────────────────────

const roles = ["admin", "editor", "viewer"] as const;
type Role = (typeof roles)[number];             // "admin" | "editor" | "viewer"
type _t8 = Expect<Equal<Role, "admin" | "editor" | "viewer">>;

function isRole(value: string): value is Role {
  return (roles as readonly string[]).includes(value);
}
console.log(isRole("editor"), isRole("guest")); // Output: true false

type Point3D = [x: number, y: number, z: number];
type First = Point3D[0];                        // number
type Len = Point3D["length"];                   // 3
type _t9 = Expect<Equal<Len, 3>>;

type Orders = { id: string; lines: { sku: string; qty: number }[] }[];
type OrderLine = Orders[number]["lines"][number]; // { sku: string; qty: number }
const line: OrderLine = { sku: "K-1", qty: 2 };
console.log(line.qty, email.length); // Output: 2 5

// ─── 6. Derive a Union From an Object of Handlers ─────────────────

const handlers = {
  "user.created": (p: { id: string }) => `welcome ${p.id}`,
  "order.paid": (p: { orderId: string; amount: number }) => `paid ${p.amount}`,
};
type EventName = keyof typeof handlers;
type PayloadOf<E extends EventName> = Parameters<(typeof handlers)[E]>[0];

function dispatch<E extends EventName>(event: E, payload: PayloadOf<E>): string {
  const handler = handlers[event] as (p: PayloadOf<E>) => string;
  return handler(payload);
}
console.log(dispatch("order.paid", { orderId: "o1", amount: 250 })); // Output: paid 250
// dispatch("order.paid", { id: "x" }); // ❌ wrong payload shape

// ─── 7. Runtime typeof vs Type typeof ─────────────────────────────

const value: unknown = 42;
console.log(typeof value);  // Output: number  ← JavaScript operator at runtime
type V = typeof defaultConfig.port; // number  ← TypeScript operator at compile time
const port: V = 1;
console.log(port); // Output: 1

export {};
