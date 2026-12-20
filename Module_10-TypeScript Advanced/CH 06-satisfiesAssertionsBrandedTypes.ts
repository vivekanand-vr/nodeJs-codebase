/* ===================================================================
 * CH 06 — satisfies, Assertion Functions & Branded Types
 * ===================================================================
 *
 * `satisfies` (TS 4.9)
 *   Checks that a value MATCHES a type, but keeps the value's own,
 *   more precise inferred type.
 *
 *     const a: Config = {...}          → type is Config (precision LOST)
 *     const b = {...} as Config        → no real check (UNSAFE)
 *     const c = {...} satisfies Config → checked AND precise ✅
 *
 * ASSERTION FUNCTIONS
 *   function assert(cond: unknown, msg?: string): asserts cond
 *   function assertIsUser(x: unknown): asserts x is User
 *   After the call, TS narrows the type for the REST of the scope
 *   (unlike type guards, which narrow only inside an if).
 *
 * BRANDED (NOMINAL) TYPES
 *   TS is STRUCTURAL: UserId (string) and OrderId (string) are
 *   interchangeable — a common bug source. A "brand" makes them distinct:
 *     type UserId = string & { readonly __brand: "UserId" }
 *   Values are created through a validating constructor function.
 *
 * TYPE GUARD vs ASSERTION vs `as`
 * ┌────────────────────┬──────────────────────┬─────────────────────────┐
 * │ x is T  (guard)    │ returns boolean      │ narrows in if-branches  │
 * │ asserts x is T     │ throws if invalid    │ narrows after the call  │
 * │ x as T             │ no runtime check     │ "trust me" — avoid      │
 * └────────────────────┴──────────────────────┴─────────────────────────┘
 *
 * IMPORTANT NOTES
 * 1. Assertion functions must be declared with an explicit type
 *    annotation when used as methods/arrow consts.
 * 2. Brands exist only at compile time — zero runtime cost.
 * =================================================================== */

// ─── 1. The Problem `satisfies` Solves ────────────────────────────

type Theme = Record<"primary" | "background", string | { light: string; dark: string }>;

const annotated: Theme = {
  primary: "#E6FF00",
  background: { light: "#FFFDF0", dark: "#0A0A0B" },
};
// annotated.background.dark; // ❌ TS only knows `string | {light, dark}` now

const theme = {
  primary: "#E6FF00",
  background: { light: "#FFFDF0", dark: "#0A0A0B" },
} satisfies Theme;
console.log(theme.background.dark, theme.primary.toLowerCase()); // Output: #0A0A0B #e6ff00

// Still CHECKED: typos and missing keys are errors
// const bad = { primry: "#fff", background: "#000" } satisfies Theme; // ❌

// ─── 2. satisfies + as const — Exact & Validated ──────────────────

type Route = { path: `/${string}`; auth: boolean };
const routes = {
  home: { path: "/", auth: false },
  dashboard: { path: "/dashboard", auth: true },
} as const satisfies Record<string, Route>;

type RouteName = keyof typeof routes;                     // "home" | "dashboard"
type DashboardPath = (typeof routes)["dashboard"]["path"]; // "/dashboard" (literal!)
const dp: DashboardPath = "/dashboard";
console.log(Object.keys(routes) as RouteName[], dp); // Output: [ 'home', 'dashboard' ] /dashboard

// ─── 3. Assertion Functions ───────────────────────────────────────

function assert(condition: unknown, message = "Assertion failed"): asserts condition {
  if (!condition) throw new Error(message);
}

function getUserName(user: { name?: string }) {
  assert(user.name, "user.name is required");
  return user.name.toUpperCase(); // narrowed to string for the rest of the function
}
console.log(getUserName({ name: "zara" })); // Output: ZARA
try {
  getUserName({});
} catch (e) {
  console.log((e as Error).message); // Output: user.name is required
}

interface Product {
  sku: string;
  price: number;
}
function assertIsProduct(value: unknown): asserts value is Product {
  if (
    typeof value !== "object" ||
    value === null ||
    typeof (value as Record<string, unknown>).sku !== "string" ||
    typeof (value as Record<string, unknown>).price !== "number"
  ) {
    throw new TypeError("Not a Product");
  }
}
const body: unknown = JSON.parse('{"sku":"K-1","price":250}');
assertIsProduct(body);
console.log(body.price * 2); // Output: 500  (body is Product from here on)

// assertNever for exhaustive checks
function assertNever(x: never): never {
  throw new Error(`Unhandled case: ${JSON.stringify(x)}`);
}
type Shape = { kind: "circle"; r: number } | { kind: "square"; s: number };
function area(shape: Shape): number {
  switch (shape.kind) {
    case "circle": return Math.PI * shape.r ** 2;
    case "square": return shape.s ** 2;
    default: return assertNever(shape); // adding a new kind → compile error here
  }
}
console.log(area({ kind: "square", s: 4 })); // Output: 16

// ─── 4. Branded Types ─────────────────────────────────────────────

declare const brand: unique symbol;
type Brand<T, B extends string> = T & { readonly [brand]: B };

type UserId = Brand<string, "UserId">;
type OrderId = Brand<string, "OrderId">;
type Email = Brand<string, "Email">;
type PositiveInt = Brand<number, "PositiveInt">;

// "Smart constructors" — the ONLY way to obtain a branded value
const UserId = (raw: string): UserId => {
  if (!/^usr_[a-z0-9]+$/.test(raw)) throw new Error(`Invalid UserId: ${raw}`);
  return raw as UserId;
};
const OrderId = (raw: string) => raw as OrderId;
const Email = (raw: string): Email => {
  if (!raw.includes("@")) throw new Error(`Invalid email: ${raw}`);
  return raw.toLowerCase() as Email;
};
function toPositiveInt(n: number): PositiveInt {
  if (!Number.isInteger(n) || n <= 0) throw new RangeError(`${n} is not a positive integer`);
  return n as PositiveInt;
}

function getOrdersForUser(userId: UserId, limit: PositiveInt) {
  return `orders of ${userId} (limit ${limit})`;
}
const uid = UserId("usr_42");
const oid = OrderId("ord_7");
console.log(getOrdersForUser(uid, toPositiveInt(10))); // Output: orders of usr_42 (limit 10)
// getOrdersForUser(oid, toPositiveInt(10));  // ❌ OrderId is not a UserId
// getOrdersForUser("usr_42", 10);            // ❌ raw string/number not accepted
console.log(uid.startsWith("usr_"), oid.length); // Output: true 5  (still behaves like a string)

// Validated-once data: functions downstream never re-validate
function sendWelcome(to: Email) {
  return `sending to ${to}`;
}
console.log(sendWelcome(Email("Dev@Site.IO"))); // Output: sending to dev@site.io

// ─── 5. Branded Units (prevent unit mix-ups) ──────────────────────

type Milliseconds = Brand<number, "ms">;
type Seconds = Brand<number, "s">;
const ms = (n: number) => n as Milliseconds;
const secondsToMs = (s: Seconds) => (s * 1000) as Milliseconds;
function setTimeoutTyped(fn: () => void, delay: Milliseconds) {
  return setTimeout(fn, delay);
}
setTimeoutTyped(() => console.log("typed timeout fired"), ms(5)); // Output (later): typed timeout fired
// setTimeoutTyped(() => {}, 5 as Seconds); // ❌ seconds are not milliseconds
const delay = secondsToMs(2 as Seconds);
console.log(delay); // Output: 2000

// ─── 6. When `as` Is Acceptable ───────────────────────────────────

// ✅ Inside smart constructors (after validation), or for DOM lookups you
//    KNOW exist:   const canvas = document.getElementById("c") as HTMLCanvasElement;
// ❌ Never to silence real errors:   const user = {} as User;

export {};
