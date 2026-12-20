/* ===================================================================
 * CH 10 — Type Challenges Arena (Type-Level Programming)
 * ===================================================================
 *
 * HOW THIS FILE WORKS
 *   Each challenge is a type you implement. The `Expect<Equal<...>>`
 *   lines are TESTS run by the compiler: if your type is wrong, the file
 *   fails to type-check (`npx tsc --noEmit`). No runtime involved.
 *
 *   The solutions are written in. To PRACTISE, delete a solution body
 *   (replace it with `any`) and rebuild it until the tests pass again.
 *
 * TOOLBOX RECAP
 * ┌──────────────────────────┬─────────────────────────────────────────┐
 * │ Conditional types        │ A extends B ? X : Y                     │
 * │ infer                    │ pattern-match pieces out of a type      │
 * │ Mapped types             │ { [K in keyof T]: ... }  + `as` remap   │
 * │ Recursion                │ a type that references itself           │
 * │ Variadic tuples          │ [...T, U], [infer H, ...infer R]        │
 * │ Template literals        │ `${infer A}${infer B}`                  │
 * │ Counting                 │ build tuples, read ["length"]           │
 * └──────────────────────────┴─────────────────────────────────────────┘
 *
 * LEVELS: 🟢 easy · 🟡 medium · 🔴 hard
 * =================================================================== */

type Equal<X, Y> = (<T>() => T extends X ? 1 : 2) extends <T>() => T extends Y ? 1 : 2 ? true : false;
type Expect<T extends true> = T;
type NotEqual<X, Y> = true extends Equal<X, Y> ? false : true;

// ─── 🟢 1. MyPick ─────────────────────────────────────────────────
type MyPick<T, K extends keyof T> = { [P in K]: T[P] };
interface Todo { title: string; description: string; completed: boolean }
type _1 = Expect<Equal<MyPick<Todo, "title" | "completed">, { title: string; completed: boolean }>>;

// ─── 🟢 2. MyReadonly ─────────────────────────────────────────────
type MyReadonly<T> = { readonly [K in keyof T]: T[K] };
type _2 = Expect<Equal<MyReadonly<{ a: 1 }>, { readonly a: 1 }>>;

// ─── 🟢 3. TupleToObject ──────────────────────────────────────────
type TupleToObject<T extends readonly PropertyKey[]> = { [K in T[number]]: K };
const tuple = ["tesla", "bmw"] as const;
type _3 = Expect<Equal<TupleToObject<typeof tuple>, { tesla: "tesla"; bmw: "bmw" }>>;

// ─── 🟢 4. First of Array ─────────────────────────────────────────
type First<T extends readonly unknown[]> = T extends readonly [infer H, ...unknown[]] ? H : never;
type _4a = Expect<Equal<First<[3, 2, 1]>, 3>>;
type _4b = Expect<Equal<First<[]>, never>>;

// ─── 🟢 5. Length of Tuple ────────────────────────────────────────
type Length<T extends readonly unknown[]> = T["length"];
type _5 = Expect<Equal<Length<["a", "b", "c"]>, 3>>;

// ─── 🟢 6. MyIf ───────────────────────────────────────────────────
type MyIf<C extends boolean, T, F> = C extends true ? T : F;
type _6 = Expect<Equal<MyIf<false, "a", "b">, "b">>;

// ─── 🟢 7. Concat & Push ──────────────────────────────────────────
type Concat<A extends readonly unknown[], B extends readonly unknown[]> = [...A, ...B];
type Push<T extends unknown[], U> = [...T, U];
type _7a = Expect<Equal<Concat<[1], [2, 3]>, [1, 2, 3]>>;
type _7b = Expect<Equal<Push<[1, 2], "3">, [1, 2, "3"]>>;

// ─── 🟢 8. Includes ───────────────────────────────────────────────
type Includes<T extends readonly unknown[], U> = T extends [infer H, ...infer R]
  ? Equal<H, U> extends true ? true : Includes<R, U>
  : false;
type _8a = Expect<Equal<Includes<["Kars", "Esidisi"], "Kars">, true>>;
type _8b = Expect<Equal<Includes<[boolean], false>, false>>; // exact match, not assignability

// ─── 🟡 9. MyOmit ─────────────────────────────────────────────────
type MyOmit<T, K extends keyof T> = { [P in keyof T as P extends K ? never : P]: T[P] };
type _9 = Expect<Equal<MyOmit<Todo, "description">, { title: string; completed: boolean }>>;

// ─── 🟡 10. DeepReadonly ──────────────────────────────────────────
type DeepReadonly<T> = T extends (...a: any[]) => any ? T : { readonly [K in keyof T]: DeepReadonly<T[K]> };
type _10 = Expect<Equal<DeepReadonly<{ a: { b: string[] } }>, { readonly a: { readonly b: readonly string[] } }>>;

// ─── 🟡 11. TupleToUnion ──────────────────────────────────────────
type TupleToUnion<T extends readonly unknown[]> = T[number];
type _11 = Expect<Equal<TupleToUnion<[1, "2", true]>, 1 | "2" | true>>;

// ─── 🟡 12. Last & Pop ────────────────────────────────────────────
type Last<T extends unknown[]> = T extends [...unknown[], infer L] ? L : never;
type Pop<T extends unknown[]> = T extends [...infer R, unknown] ? R : [];
type _12a = Expect<Equal<Last<[3, 2, 1]>, 1>>;
type _12b = Expect<Equal<Pop<[3, 2, 1]>, [3, 2]>>;

// ─── 🟡 13. Promise.all Typing ────────────────────────────────────
declare function PromiseAll<T extends readonly unknown[]>(values: readonly [...T]): Promise<{ -readonly [K in keyof T]: Awaited<T[K]> }>;
// (wrapped in a never-called function: `declare`d functions don't exist at runtime)
const testPromiseAll = () => PromiseAll([1, Promise.resolve("x"), Promise.resolve(Promise.resolve(true))] as const);
type _13 = Expect<Equal<ReturnType<typeof testPromiseAll>, Promise<[1, string, boolean]>>>;

// ─── 🟡 14. Trim (template literals) ──────────────────────────────
type Space = " " | "\n" | "\t";
type TrimLeft<S extends string> = S extends `${Space}${infer R}` ? TrimLeft<R> : S;
type TrimRight<S extends string> = S extends `${infer L}${Space}` ? TrimRight<L> : S;
type Trim<S extends string> = TrimLeft<TrimRight<S>>;
type _14 = Expect<Equal<Trim<"  hello \n">, "hello">>;

// ─── 🟡 15. Replace & ReplaceAll ──────────────────────────────────
type Replace<S extends string, From extends string, To extends string> = From extends ""
  ? S
  : S extends `${infer L}${From}${infer R}` ? `${L}${To}${R}` : S;
type ReplaceAll<S extends string, From extends string, To extends string> = From extends ""
  ? S
  : S extends `${infer L}${From}${infer R}` ? `${L}${To}${ReplaceAll<R, From, To>}` : S;
type _15a = Expect<Equal<Replace<"a-b-c", "-", "+">, "a+b-c">>;
type _15b = Expect<Equal<ReplaceAll<"a-b-c", "-", "+">, "a+b+c">>;

// ─── 🟡 16. Chainable Options (builder typing) ────────────────────
type Chainable<Acc = {}> = {
  option<K extends string, V>(key: K extends keyof Acc ? never : K, value: V): Chainable<Omit<Acc, K> & Record<K, V>>;
  get(): { [P in keyof Acc]: Acc[P] };
};
declare const config: Chainable;
const testChainable = () => config.option("port", 3000).option("host", "localhost").get();
type _16 = Expect<Equal<ReturnType<typeof testChainable>, { port: number; host: string }>>;
// config.option("port", 1).option("port", 2); // ❌ duplicate key rejected

// ─── 🔴 17. UnionToIntersection ───────────────────────────────────
type UnionToIntersection<U> = (U extends unknown ? (x: U) => void : never) extends (x: infer I) => void ? I : never;
type _17 = Expect<Equal<UnionToIntersection<{ a: 1 } | { b: 2 }>, { a: 1 } & { b: 2 }>>;

// ─── 🔴 18. Get (deep path access) ────────────────────────────────
type Get<T, Path extends string> = Path extends `${infer K}.${infer Rest}`
  ? K extends keyof T ? Get<T[K], Rest> : never
  : Path extends keyof T ? T[Path] : never;
type Data = { user: { profile: { email: string; age: number } } };
type _18 = Expect<Equal<Get<Data, "user.profile.email">, string>>;

// ─── 🔴 19. Type-Level Arithmetic (tuple counting) ────────────────
type BuildTuple<N extends number, Acc extends unknown[] = []> = Acc["length"] extends N ? Acc : BuildTuple<N, [...Acc, unknown]>;
type Add<A extends number, B extends number> = [...BuildTuple<A>, ...BuildTuple<B>]["length"];
type Subtract<A extends number, B extends number> = BuildTuple<A> extends [...BuildTuple<B>, ...infer R] ? R["length"] : never;
type _19a = Expect<Equal<Add<7, 5>, 12>>;
type _19b = Expect<Equal<Subtract<10, 4>, 6>>;

// ─── 🔴 20. IsUnion ───────────────────────────────────────────────
type IsUnion<T, U = T> = [T] extends [never] ? false : T extends unknown ? ([U] extends [T] ? false : true) : never;
type _20a = Expect<Equal<IsUnion<string | number>, true>>;
type _20b = Expect<Equal<IsUnion<string>, false>>;

// ─── 🔴 21. Typed Route Params Object ─────────────────────────────
type ParseParams<P extends string> = P extends `${string}:${infer Param}/${infer Rest}`
  ? { [K in Param | keyof ParseParams<Rest>]: string }
  : P extends `${string}:${infer Param}` ? { [K in Param]: string } : {};
type _21 = Expect<Equal<ParseParams<"/org/:orgId/repo/:repoId">, { orgId: string; repoId: string }>>;

// ─── 🔴 22. Sanity: NotEqual helper works ─────────────────────────
type _22 = Expect<NotEqual<{ a: 1 }, { a: 2 }>>;

// A tiny runtime footprint so the file is also executable:
console.log("All type challenges compiled ✔"); // Output: All type challenges compiled ✔

export {};
