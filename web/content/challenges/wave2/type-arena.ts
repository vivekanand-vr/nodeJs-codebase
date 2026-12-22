/** Track 4.5 — Type Challenges Arena: type-level puzzles, graded only by the type checker. */
import type { Challenge } from "../../../src/lib/content/challenge-types.ts";
import { src, t } from "../define.ts";

const TODO = "interface Todo {\n  title: string;\n  done: boolean;\n  due: number;\n}";

export const typeArena: Record<string, Challenge[]> = {
  "type-challenges/type-challenges": [
    t(
      "easy",
      "my-pick",
      "MyPick",
      "Implement `Pick<T, K>` without using it: keep only the keys `K` of `T`. Unknown keys must be rejected.",
      "type MyPick<T, K> = any;",
      [
        [
          "picks the keys",
          `${TODO}\ntype T = Expect<Equal<MyPick<Todo, "title" | "done">, { title: string; done: boolean }>>;`,
        ],
        ["rejects unknown keys", `${TODO}\n// @ts-expect-error\ntype T = MyPick<Todo, "nope">;`],
      ],
      ["Constrain `K extends keyof T`.", "`{ [P in K]: T[P] }`"],
      "type MyPick<T, K extends keyof T> = { [P in K]: T[P] };",
    ),
    t(
      "easy",
      "my-readonly",
      "MyReadonly",
      "Implement `Readonly<T>` without using it.",
      "type MyReadonly<T> = any;",
      [["marks every property", `${TODO}\ntype T = Expect<Equal<MyReadonly<Todo>, Readonly<Todo>>>;`]],
      ["Add the `readonly` modifier in a mapped type."],
      "type MyReadonly<T> = { readonly [P in keyof T]: T[P] };",
    ),
    t(
      "easy",
      "tuple-to-union",
      "TupleToUnion",
      "Turn a tuple type into the union of its elements.",
      "type TupleToUnion<T extends unknown[]> = any;",
      [
        ["unions the elements", 'type T = Expect<Equal<TupleToUnion<[1, "a", true]>, 1 | "a" | true>>;'],
        ["empty tuple is never", "type T = Expect<Equal<TupleToUnion<[]>, never>>;"],
      ],
      ["Indexed access with `number`."],
      "type TupleToUnion<T extends unknown[]> = T[number];",
    ),
    t(
      "easy",
      "first",
      "First element",
      "`First<T>` is the first element of a tuple, or `never` when it is empty.",
      "type First<T extends unknown[]> = any;",
      [
        ["takes the head", "type T = Expect<Equal<First<[3, 2, 1]>, 3>>;"],
        ["keeps undefined", "type T = Expect<Equal<First<[undefined]>, undefined>>;"],
        ["empty is never", "type T = Expect<Equal<First<[]>, never>>;"],
      ],
      ["Match the shape: `T extends [infer H, ...unknown[]]`."],
      "type First<T extends unknown[]> = T extends [infer H, ...unknown[]] ? H : never;",
    ),
    t(
      "medium",
      "my-exclude",
      "MyExclude",
      "Implement `Exclude<T, U>`: remove from the union `T` everything assignable to `U`.",
      "type MyExclude<T, U> = any;",
      [
        ["removes members", 'type T = Expect<Equal<MyExclude<"a" | "b" | "c", "a">, "b" | "c">>;'],
        [
          "removes by shape",
          "type T = Expect<Equal<MyExclude<string | number | (() => void), Function>, string | number>>;",
        ],
      ],
      ["A conditional type on a bare type parameter distributes over unions."],
      "type MyExclude<T, U> = T extends U ? never : T;",
    ),
    t(
      "medium",
      "my-return-type",
      "MyReturnType",
      "Implement `ReturnType<F>` with `infer`.",
      "type MyReturnType<F> = any;",
      [
        ["infers the result", "type T = Expect<Equal<MyReturnType<() => string>, string>>;"],
        [
          "works with parameters",
          "type T = Expect<Equal<MyReturnType<(a: number, b: number) => Promise<number>>, Promise<number>>>;",
        ],
      ],
      ["`F extends (...args: never[]) => infer R ? R : never`"],
      "type MyReturnType<F> = F extends (...args: never[]) => infer R ? R : never;",
    ),
    t(
      "medium",
      "my-awaited",
      "MyAwaited",
      "Unwrap promises, however deeply nested.",
      "type MyAwaited<T> = any;",
      [
        ["unwraps one", "type T = Expect<Equal<MyAwaited<Promise<string>>, string>>;"],
        ["unwraps nested", "type T = Expect<Equal<MyAwaited<Promise<Promise<number>>>, number>>;"],
        ["leaves values", "type T = Expect<Equal<MyAwaited<boolean>, boolean>>;"],
      ],
      ["Recurse in the true branch."],
      "type MyAwaited<T> = T extends PromiseLike<infer V> ? MyAwaited<V> : T;",
    ),
    t(
      "medium",
      "my-omit",
      "MyOmit",
      "Implement `Omit<T, K>` without using `Omit` or `Pick`.",
      "type MyOmit<T, K extends keyof any> = any;",
      [["drops the keys", `${TODO}\ntype T = Expect<Equal<MyOmit<Todo, "due">, { title: string; done: boolean }>>;`]],
      ["Remap keys with `as`, turning unwanted ones into `never`."],
      "type MyOmit<T, K extends keyof any> = { [P in keyof T as P extends K ? never : P]: T[P] };",
    ),
    t(
      "medium",
      "tuple-to-object",
      "TupleToObject",
      "Turn a tuple of keys into an object whose values equal the keys. Non-key elements must be rejected.",
      "type TupleToObject<T> = any;",
      [
        [
          "builds the object",
          'const cars = ["vw", "bmw"] as const;\ntype T = Expect<Equal<TupleToObject<typeof cars>, { vw: "vw"; bmw: "bmw" }>>;',
        ],
        ["rejects non-keys", "// @ts-expect-error\ntype T = TupleToObject<[[1, 2]]>;"],
      ],
      ["Constrain `T extends readonly PropertyKey[]`.", "`{ [V in T[number]]: V }`"],
      "type TupleToObject<T extends readonly PropertyKey[]> = { [V in T[number]]: V };",
    ),
    t(
      "hard",
      "deep-readonly",
      "DeepReadonly",
      "Make every property readonly at every depth. Functions stay as they are.",
      "type DeepReadonly<T> = any;",
      [
        [
          "locks nested objects",
          "type T = Expect<Equal<DeepReadonly<{ a: { b: { c: 1 } } }>, { readonly a: { readonly b: { readonly c: 1 } } }>>;",
        ],
        ["keeps functions", "type T = Expect<Equal<DeepReadonly<{ f: () => void }>, { readonly f: () => void }>>;"],
        ["locks arrays", "type T = Expect<Equal<DeepReadonly<{ xs: number[] }>, { readonly xs: readonly number[] }>>;"],
      ],
      [
        "Mapped types keep arrays as arrays.",
        "Return `T` for functions and primitives, else recurse into each property.",
      ],
      src(
        "type DeepReadonly<T> = T extends Function",
        "  ? T",
        "  : T extends object",
        "    ? { readonly [P in keyof T]: DeepReadonly<T[P]> }",
        "    : T;",
      ),
    ),
    t(
      "hard",
      "camel-case",
      "CamelCase",
      "Turn a `snake_case` string type into `camelCase`.",
      "type CamelCase<S extends string> = any;",
      [
        ["one word", 'type T = Expect<Equal<CamelCase<"name">, "name">>;'],
        ["several words", 'type T = Expect<Equal<CamelCase<"user_first_name">, "userFirstName">>;'],
      ],
      ["Split with a template pattern: `${infer Head}_${infer Tail}`.", "Recurse on `Capitalize<Tail>`."],
      "type CamelCase<S extends string> = S extends `${infer H}_${infer R}` ? `${H}${CamelCase<Capitalize<R>>}` : S;",
    ),
    t(
      "hard",
      "union-to-intersection",
      "UnionToIntersection",
      "Turn `A | B` into `A & B`.",
      "type UnionToIntersection<U> = any;",
      [
        [
          "intersects objects",
          "type T = Expect<Equal<UnionToIntersection<{ a: 1 } | { b: 2 }>, { a: 1 } & { b: 2 }>>;",
        ],
        ["impossible mixes are never", 'type T = Expect<Equal<UnionToIntersection<"a" | "b">, never>>;'],
      ],
      [
        "Function parameters are contravariant.",
        "Distribute `U` into `(x: U) => void`, then `infer` the parameter of the union of functions.",
      ],
      src(
        "type UnionToIntersection<U> = (U extends unknown ? (x: U) => void : never) extends (x: infer I) => void",
        "  ? I",
        "  : never;",
      ),
    ),
  ],
};
