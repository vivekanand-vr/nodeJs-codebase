/** Track 4.3 — Advanced Types. Generics has its own file in ../ts-advanced-types/. */
import type { Challenge } from "../../../src/lib/content/challenge-types.ts";
import { src, t } from "../define.ts";

const K = "ts-advanced-types";

export const advancedTypes: Record<string, Challenge[]> = {
  [`${K}/keyof-typeof-indexed-access`]: [
    t(
      "easy",
      "route-names",
      "Types from a value",
      "Derive `RouteName` (the keys of `routes`) and `RoutePath` (its values) from the object, without writing the strings again.",
      src(
        'const routes = { home: "/", about: "/about", user: "/user" } as const;',
        "",
        "type RouteName = string;",
        "type RoutePath = string;",
      ),
      [
        ["RouteName is the union of keys", 'type T = Expect<Equal<RouteName, "home" | "about" | "user">>;'],
        ["RoutePath is the union of values", 'type T = Expect<Equal<RoutePath, "/" | "/about" | "/user">>;'],
      ],
      ["`typeof routes` turns the value into a type.", "Index it with `keyof typeof routes` to get the values."],
      src(
        'const routes = { home: "/", about: "/about", user: "/user" } as const;',
        "",
        "type RouteName = keyof typeof routes;",
        "type RoutePath = (typeof routes)[RouteName];",
      ),
    ),
    t(
      "medium",
      "get-prop",
      "A typed getter",
      "Type `getProp(obj, key)` so that only real keys are accepted and the result has that property's type.",
      src("function getProp(obj: any, key: string): any {", "  return obj[key];", "}"),
      [
        [
          "returns the property's type",
          'const u = { id: 1, name: "Ann" };\nconst n = getProp(u, "name");\ntype T = Expect<Equal<typeof n, string>>;',
        ],
        ["rejects unknown keys", '// @ts-expect-error\ngetProp({ id: 1 }, "nope");'],
      ],
      ["Use two type parameters: `<T, K extends keyof T>`.", "The return type is `T[K]`."],
      src("function getProp<T, K extends keyof T>(obj: T, key: K): T[K] {", "  return obj[key];", "}"),
      [["reads the value", "assert.equal(getProp({ a: 5 }, 'a'), 5)"]],
    ),
    t(
      "medium",
      "element-type",
      "Element of an array",
      "Derive `Role` from the `roles` array, and `UserId` from the `User` interface's nested type.",
      src(
        'const roles = ["admin", "editor", "viewer"] as const;',
        "interface User {",
        "  account: { id: number; plan: string };",
        "}",
        "",
        "type Role = string;",
        "type UserId = unknown;",
      ),
      [
        ["Role comes from the array", 'type T = Expect<Equal<Role, "admin" | "editor" | "viewer">>;'],
        ["UserId comes from the interface", "type T = Expect<Equal<UserId, number>>;"],
      ],
      ["`(typeof roles)[number]` is the element type.", 'Indexed access chains: `User["account"]["id"]`.'],
      src(
        'const roles = ["admin", "editor", "viewer"] as const;',
        "interface User {",
        "  account: { id: number; plan: string };",
        "}",
        "",
        "type Role = (typeof roles)[number];",
        'type UserId = User["account"]["id"];',
      ),
    ),
  ],

  [`${K}/conditional-types-and-infer`]: [
    t(
      "easy",
      "element-of",
      "Unwrap an array",
      "Write `ElementOf<T>`: the element type when `T` is an array, otherwise `T` itself.",
      "type ElementOf<T> = T;",
      [
        ["unwraps arrays", "type T = Expect<Equal<ElementOf<string[]>, string>>;"],
        ["leaves other types", "type T = Expect<Equal<ElementOf<number>, number>>;"],
        ["distributes over unions", "type T = Expect<Equal<ElementOf<string[] | boolean>, string | boolean>>;"],
      ],
      ["`T extends (infer E)[] ? E : T`"],
      "type ElementOf<T> = T extends (infer E)[] ? E : T;",
    ),
    t(
      "medium",
      "params",
      "Arguments of a function",
      "Write `Args<F>` (the parameter tuple) and `Result<F>` (the return type) with `infer`. Don't use the built-in `Parameters`.",
      src("type Args<F> = unknown[];", "type Result<F> = unknown;"),
      [
        [
          "infers the parameters",
          "type T = Expect<Equal<Args<(a: number, b: string) => void>, [a: number, b: string]>>;",
        ],
        ["infers the result", "type T = Expect<Equal<Result<() => boolean>, boolean>>;"],
        ["non-functions give never", "type T = Expect<Equal<Result<string>, never>>;"],
      ],
      ["Match `F extends (...args: infer A) => unknown`.", "Return `never` in the false branch."],
      src(
        "type Args<F> = F extends (...args: infer A) => unknown ? A : never;",
        "type Result<F> = F extends (...args: never[]) => infer R ? R : never;",
      ),
    ),
    t(
      "hard",
      "flatten",
      "Flatten all the way",
      "Write the recursive type `Flatten<T>` that turns a nested array type into its innermost element type, and type the function that does it at runtime.",
      src(
        "type Flatten<T> = T;",
        "",
        "function deepFirst<T>(value: T): unknown {",
        "  return Array.isArray(value) ? deepFirst(value[0]) : value;",
        "}",
      ),
      [
        ["flattens deeply", "type T = Expect<Equal<Flatten<number[][][]>, number>>;"],
        ["leaves a plain type", "type T = Expect<Equal<Flatten<string>, string>>;"],
        [
          "the function returns the flat type",
          'const s = deepFirst([["a"]]);\ntype T = Expect<Equal<typeof s, string>>;',
        ],
      ],
      [
        "The type can refer to itself: `T extends (infer E)[] ? Flatten<E> : T`.",
        "Inside the function, return `Flatten<T>` with an `as` assertion.",
      ],
      src(
        "type Flatten<T> = T extends (infer E)[] ? Flatten<E> : T;",
        "",
        "function deepFirst<T>(value: T): Flatten<T> {",
        "  return (Array.isArray(value) ? deepFirst(value[0]) : value) as Flatten<T>;",
        "}",
      ),
      [["finds the first leaf", "assert.equal(deepFirst([[['x']]]), 'x')"]],
    ),
  ],

  [`${K}/mapped-and-template-literal-types`]: [
    t(
      "easy",
      "flags",
      "Every key, a boolean",
      "Write `Flags<T>`: the same keys as `T`, each typed `boolean`, and all optional.",
      "type Flags<T> = T;",
      [["maps every key", "type T = Expect<Equal<Flags<{ a: string; b: number }>, { a?: boolean; b?: boolean }>>;"]],
      ["A mapped type: `{ [K in keyof T]?: boolean }`."],
      "type Flags<T> = { [K in keyof T]?: boolean };",
    ),
    t(
      "medium",
      "getters",
      "Generate getter names",
      "Write `Getters<T>` that turns `{ name: string }` into `{ getName: () => string }` using key remapping.",
      "type Getters<T> = T;",
      [
        [
          "renames and wraps every key",
          "type T = Expect<Equal<Getters<{ name: string; age: number }>, { getName: () => string; getAge: () => number }>>;",
        ],
      ],
      ["Remap with `as` inside the mapped type.", "`get${Capitalize<K & string>}` is the new key."],
      src("type Getters<T> = {", "  [K in keyof T as `get${Capitalize<K & string>}`]: () => T[K];", "};"),
    ),
    t(
      "hard",
      "event-names",
      "Template literal events",
      "Write `EventName<T>`: for each string key `k` of `T`, the union member `` `${k}Changed` ``. Then type `watch(model, event, handler)` so only those names are accepted and the handler gets that property's type.",
      src(
        "type EventName<T> = string;",
        "",
        "function watch<T>(model: T, event: string, handler: (value: any) => void): void {",
        '  handler((model as any)[event.replace(/Changed$/, "")]);',
        "}",
      ),
      [
        ["builds the event names", 'type T = Expect<Equal<EventName<{ x: 1; y: 2 }>, "xChanged" | "yChanged">>;'],
        [
          "the handler gets the property type",
          'watch({ age: 3 }, "ageChanged", (v) => {\n  type T = Expect<Equal<typeof v, number>>;\n});',
        ],
        ["rejects unknown events", '// @ts-expect-error\nwatch({ age: 3 }, "nameChanged", () => {});'],
      ],
      ["`${keyof T & string}Changed`", "Make the key generic: `K extends keyof T & string`, the event `${K}Changed`."],
      src(
        "type EventName<T> = `${keyof T & string}Changed`;",
        "",
        "function watch<T, K extends keyof T & string>(model: T, event: `${K}Changed`, handler: (value: T[K]) => void): void {",
        '  handler(model[event.replace(/Changed$/, "") as K]);',
        "}",
      ),
      [
        [
          "calls the handler with the value",
          "let got; watch({ n: 4 }, 'nChanged', (v) => (got = v)); assert.equal(got, 4)",
        ],
      ],
    ),
  ],

  [`${K}/utility-types-complete`]: [
    t(
      "easy",
      "pick-omit",
      "Shape a public user",
      "Using utility types, define `PublicUser` (everything but `password`) and `UserPatch` (any of `name` and `email`, all optional).",
      src(
        "interface User {",
        "  id: number;",
        "  name: string;",
        "  email: string;",
        "  password: string;",
        "}",
        "",
        "type PublicUser = User;",
        "type UserPatch = User;",
      ),
      [
        ["PublicUser has no password", 'type T = Expect<Equal<keyof PublicUser, "id" | "name" | "email">>;'],
        ["UserPatch is partial", "const a: UserPatch = {};\nconst b: UserPatch = { name: 'x' };"],
        ["UserPatch cannot change the id", "// @ts-expect-error\nconst a: UserPatch = { id: 2 };"],
      ],
      ['`Omit<User, "password">`', '`Partial<Pick<User, "name" | "email">>`'],
      src(
        "interface User {",
        "  id: number;",
        "  name: string;",
        "  email: string;",
        "  password: string;",
        "}",
        "",
        'type PublicUser = Omit<User, "password">;',
        'type UserPatch = Partial<Pick<User, "name" | "email">>;',
      ),
    ),
    t(
      "medium",
      "record",
      "A complete lookup table",
      "Type `labels` so that the compiler demands a label for every `Status` and rejects any other key.",
      src(
        'type Status = "open" | "busy" | "done";',
        "",
        "type Labels = { [key: string]: string };",
        'const labels: Labels = { open: "Open", busy: "Busy", done: "Done" };',
      ),
      [
        ["every status is a key", "type T = Expect<Equal<keyof Labels, Status>>;"],
        ["a missing label is an error", '// @ts-expect-error\nconst a: Labels = { open: "Open" };'],
      ],
      ["`Record<Status, string>`"],
      src(
        'type Status = "open" | "busy" | "done";',
        "",
        "type Labels = Record<Status, string>;",
        'const labels: Labels = { open: "Open", busy: "Busy", done: "Done" };',
      ),
    ),
    t(
      "hard",
      "from-function",
      "Types from an async function",
      'Without repeating any shape, derive `Order` (what `fetchOrder` resolves to), `FetchArgs` (its parameters) and `OpenOrder` (the orders whose status is not `"done"`).',
      src(
        "async function fetchOrder(id: number, fresh: boolean) {",
        '  return { id, fresh, status: "open" as "open" | "busy" | "done" };',
        "}",
        "",
        "type Order = unknown;",
        "type FetchArgs = unknown;",
        "type OpenOrder = unknown;",
      ),
      [
        [
          "Order is the awaited result",
          'type T = Expect<Equal<Order, { id: number; fresh: boolean; status: "open" | "busy" | "done" }>>;',
        ],
        ["FetchArgs is the parameter tuple", "type T = Expect<Equal<FetchArgs, [id: number, fresh: boolean]>>;"],
        ["OpenOrder excludes done", 'type T = Expect<Equal<OpenOrder["status"], "open" | "busy">>;'],
      ],
      ["`Awaited<ReturnType<typeof fetchOrder>>`", '`Exclude<Order["status"], "done">` gives the other statuses.'],
      src(
        "async function fetchOrder(id: number, fresh: boolean) {",
        '  return { id, fresh, status: "open" as "open" | "busy" | "done" };',
        "}",
        "",
        "type Order = Awaited<ReturnType<typeof fetchOrder>>;",
        "type FetchArgs = Parameters<typeof fetchOrder>;",
        'type OpenOrder = Omit<Order, "status"> & { status: Exclude<Order["status"], "done"> };',
      ),
    ),
  ],
};
