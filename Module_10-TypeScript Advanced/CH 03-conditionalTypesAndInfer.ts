/* ===================================================================
 * CH 03 — Conditional Types & `infer`
 * ===================================================================
 *
 * CONDITIONAL TYPES — "if/else" for types
 *     T extends U ? X : Y
 *   If T is assignable to U the result is X, otherwise Y.
 *
 * DISTRIBUTION
 *   When T is a NAKED type parameter and you pass a UNION, the condition
 *   is applied to EACH member separately and the results are unioned:
 *     ToArray<string | number>  →  string[] | number[]
 *   Wrap in a tuple to disable it:  [T] extends [U] ? X : Y
 *
 * `infer` — pattern matching / extraction
 *   Inside the `extends` clause, `infer R` declares a type variable that
 *   TS fills in by matching:
 *     T extends Promise<infer V> ? V : T       // unwrap a promise
 *     T extends (...args: infer A) => any ? A : never
 *
 * BUILT-INS IMPLEMENTED WITH THESE TOOLS
 * ┌────────────────────┬─────────────────────────────────────────────┐
 * │ Exclude<T, U>      │ T extends U ? never : T                     │
 * │ Extract<T, U>      │ T extends U ? T : never                     │
 * │ NonNullable<T>     │ T & {}                                      │
 * │ ReturnType<F>      │ F extends (...a: any) => infer R ? R : any  │
 * │ Parameters<F>      │ F extends (...a: infer P) => any ? P : never│
 * │ Awaited<T>         │ recursive promise unwrapping                │
 * └────────────────────┴─────────────────────────────────────────────┘
 *
 * IMPORTANT NOTES
 * 1. `never` is the empty union → distributing over it yields never.
 * 2. `infer X extends string` (TS 4.7+) adds a constraint to the inference.
 * 3. Recursive conditional types are allowed, but keep depth reasonable.
 * =================================================================== */

type Equal<X, Y> = (<T>() => T extends X ? 1 : 2) extends <T>() => T extends Y ? 1 : 2 ? true : false;
type Expect<T extends true> = T;

// ─── 1. Basic Conditional Types ───────────────────────────────────

type IsString<T> = T extends string ? true : false;
type _a1 = Expect<Equal<IsString<"hi">, true>>;
type _a2 = Expect<Equal<IsString<42>, false>>;

type TypeName<T> = T extends string
  ? "string"
  : T extends number
    ? "number"
    : T extends boolean
      ? "boolean"
      : T extends Function
        ? "function"
        : "object";
type _a3 = Expect<Equal<TypeName<() => void>, "function">>;

// Value-level mirror (conditional types often model runtime branching)
function typeName<T>(v: T): TypeName<T> {
  return (typeof v === "function" ? "function" : typeof v === "object" ? "object" : typeof v) as TypeName<T>;
}
console.log(typeName(1), typeName("x"), typeName(() => 0)); // Output: number string function

// ─── 2. Distributive Behaviour ────────────────────────────────────

type ToArray<T> = T extends unknown ? T[] : never;
type _b1 = Expect<Equal<ToArray<string | number>, string[] | number[]>>;

type ToArrayNonDist<T> = [T] extends [unknown] ? T[] : never;
type _b2 = Expect<Equal<ToArrayNonDist<string | number>, (string | number)[]>>;

// Re-implementing Exclude / Extract
type MyExclude<T, U> = T extends U ? never : T;
type MyExtract<T, U> = T extends U ? T : never;
type Status = "idle" | "loading" | "success" | "error";
type _b3 = Expect<Equal<MyExclude<Status, "idle" | "loading">, "success" | "error">>;
type _b4 = Expect<Equal<MyExtract<Status | 404 | 500, number>, 404 | 500>>;

// ─── 3. `infer` — Extracting Types ────────────────────────────────

type UnwrapPromise<T> = T extends Promise<infer V> ? V : T;
type _c1 = Expect<Equal<UnwrapPromise<Promise<string>>, string>>;
type _c2 = Expect<Equal<UnwrapPromise<number>, number>>;

type ElementOf<T> = T extends readonly (infer E)[] ? E : never;
type _c3 = Expect<Equal<ElementOf<string[]>, string>>;

type MyReturnType<F> = F extends (...args: any[]) => infer R ? R : never;
type MyParameters<F> = F extends (...args: infer P) => any ? P : never;
function login(email: string, remember: boolean) {
  return { token: "t", expiresIn: 3600 };
}
type _c4 = Expect<Equal<MyReturnType<typeof login>, { token: string; expiresIn: number }>>;
type _c5 = Expect<Equal<MyParameters<typeof login>, [email: string, remember: boolean]>>;

// First / Last of a tuple
type Head<T extends readonly unknown[]> = T extends readonly [infer H, ...unknown[]] ? H : never;
type Last<T extends readonly unknown[]> = T extends readonly [...unknown[], infer L] ? L : never;
type _c6 = Expect<Equal<Head<[1, 2, 3]>, 1>>;
type _c7 = Expect<Equal<Last<[1, 2, 3]>, 3>>;

// ─── 4. Recursive Conditional Types ───────────────────────────────

type DeepAwaited<T> = T extends PromiseLike<infer V> ? DeepAwaited<V> : T;
type _d1 = Expect<Equal<DeepAwaited<Promise<Promise<Promise<number>>>>, number>>;
type _d2 = Expect<Equal<Awaited<Promise<Promise<number>>>, number>>; // built-in

type Flatten<T> = T extends readonly (infer E)[] ? Flatten<E> : T;
type _d3 = Expect<Equal<Flatten<number[][][]>, number>>;

// ─── 5. infer With Template Literals ──────────────────────────────

type RouteParams<Path extends string> = Path extends `${string}:${infer Param}/${infer Rest}`
  ? Param | RouteParams<`/${Rest}`>
  : Path extends `${string}:${infer Param}`
    ? Param
    : never;
type _e1 = Expect<Equal<RouteParams<"/users/:userId/posts/:postId">, "userId" | "postId">>;

function buildPath<P extends string>(path: P, params: Record<RouteParams<P>, string>): string {
  return path.replace(/:(\w+)/g, (_, key: string) => params[key as RouteParams<P>]);
}
console.log(buildPath("/users/:userId/posts/:postId", { userId: "7", postId: "42" })); // Output: /users/7/posts/42
// buildPath("/users/:userId", { id: "7" }); // ❌ needs `userId`

// infer with a constraint (TS 4.7+)
type NumericString<T> = T extends `${infer N extends number}` ? N : never;
type _e2 = Expect<Equal<NumericString<"42">, 42>>;

// ─── 6. Conditional Types in Function Signatures ──────────────────

type IdOrName<T extends number | string> = T extends number ? { id: T } : { name: T };
function lookup<T extends number | string>(key: T): IdOrName<T> {
  return (typeof key === "number" ? { id: key } : { name: key }) as IdOrName<T>;
}
const byId = lookup(7);        // { id: 7 }
const byName = lookup("ana");  // { name: "ana" }
console.log(byId.id, byName.name); // Output: 7 ana

// ─── 7. Filtering Object Keys by Value Type ───────────────────────

type KeysOfType<T, V> = { [K in keyof T]-?: T[K] extends V ? K : never }[keyof T];
interface Product {
  id: number;
  title: string;
  price: number;
  description?: string;
  publish: () => void;
}
type NumericKeys = KeysOfType<Product, number>;           // "id" | "price"
type FunctionKeys = KeysOfType<Product, Function>;        // "publish"
type _f1 = Expect<Equal<NumericKeys, "id" | "price">>;
type _f2 = Expect<Equal<FunctionKeys, "publish">>;

function sum<T>(items: T[], key: KeysOfType<T, number>): number {
  return items.reduce((acc, item) => acc + (item[key] as number), 0);
}
const products: Product[] = [
  { id: 1, title: "A", price: 100, publish() {} },
  { id: 2, title: "B", price: 250, publish() {} },
];
console.log(sum(products, "price")); // Output: 350
// sum(products, "title");           // ❌ title is not numeric

// ─── 8. never in Conditionals ─────────────────────────────────────

type Wrap<T> = T extends unknown ? { value: T } : never;
type _g1 = Expect<Equal<Wrap<never>, never>>; // distribution over the empty union

type IsNever<T> = [T] extends [never] ? true : false;
type _g2 = Expect<Equal<IsNever<never>, true>>;

export {};
