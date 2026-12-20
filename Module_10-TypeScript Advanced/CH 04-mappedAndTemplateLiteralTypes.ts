/* ===================================================================
 * CH 04 — Mapped Types & Template Literal Types
 * ===================================================================
 *
 * MAPPED TYPES — loop over keys to build a new object type
 *     { [K in keyof T]: Something<T[K]> }
 *
 * MODIFIERS
 * ┌──────────────────────────────┬─────────────────────────────────────┐
 * │ { readonly [K in keyof T]... │ add readonly                        │
 * │ { -readonly [K in keyof T]...│ REMOVE readonly                     │
 * │ { [K in keyof T]?: ...       │ add optional                        │
 * │ { [K in keyof T]-?: ...      │ REMOVE optional (make required)     │
 * │ { [K in keyof T as NewKey]...│ KEY REMAPPING (TS 4.1) — rename or  │
 * │                              │ filter keys (map to never = drop)   │
 * └──────────────────────────────┴─────────────────────────────────────┘
 *
 * TEMPLATE LITERAL TYPES — string manipulation at the type level
 *     type Greeting = `hello ${Name}`
 *   With unions they produce the CROSS PRODUCT:
 *     `${"sm" | "lg"}-${"red" | "blue"}` → "sm-red" | "sm-blue" | "lg-red" | "lg-blue"
 *
 * INTRINSIC STRING TYPES:  Uppercase<S> · Lowercase<S> · Capitalize<S> · Uncapitalize<S>
 *
 * KEY CONCEPTS
 * -> Partial, Required, Readonly, Pick, Record are all mapped types.
 * -> Key remapping + template literals = auto-generated APIs
 *    (getters, event handlers, setters) that stay in sync with the model.
 *
 * IMPORTANT NOTES
 * 1. Mapped types over a union of string literals create object types:
 *    { [K in "a" | "b"]: number } → { a: number; b: number }
 * 2. Homomorphic mapped types (`in keyof T`) PRESERVE optional/readonly.
 * =================================================================== */

type Equal<X, Y> = (<T>() => T extends X ? 1 : 2) extends <T>() => T extends Y ? 1 : 2 ? true : false;
type Expect<T extends true> = T;

interface User {
  readonly id: number;
  name: string;
  email?: string;
  age: number;
}

// ─── 1. Re-implementing Built-in Mapped Types ─────────────────────

type MyPartial<T> = { [K in keyof T]?: T[K] };
type MyRequired<T> = { [K in keyof T]-?: T[K] };
type MyReadonly<T> = { readonly [K in keyof T]: T[K] };
type Mutable<T> = { -readonly [K in keyof T]: T[K] };
type MyPick<T, K extends keyof T> = { [P in K]: T[P] };
type MyRecord<K extends PropertyKey, V> = { [P in K]: V };

type _a1 = Expect<Equal<MyRequired<User>["email"], string>>;
const editable: Mutable<User> = { id: 1, name: "A", age: 3 };
editable.id = 2; // allowed — readonly removed
const pick: MyPick<User, "name" | "age"> = { name: "Ana", age: 30 };
const flags: MyRecord<"darkMode" | "beta", boolean> = { darkMode: true, beta: false };
console.log(editable.id, pick.name, flags.darkMode); // Output: 2 Ana true

// ─── 2. Transforming Value Types ──────────────────────────────────

type Nullable<T> = { [K in keyof T]: T[K] | null };
type Getters<T> = { [K in keyof T]: () => T[K] };
type Validators<T> = { [K in keyof T]-?: (value: T[K]) => string | null };

const userValidators: Validators<Omit<User, "id">> = {
  name: (v) => (v.length ? null : "name required"),
  email: (v) => (v === undefined || v.includes("@") ? null : "bad email"),
  age: (v) => (v >= 0 ? null : "age must be positive"),
};
console.log(userValidators.email("nope"), userValidators.age(5)); // Output: bad email null

// ─── 3. Key Remapping with `as` ───────────────────────────────────

type GetterMethods<T> = {
  [K in keyof T as `get${Capitalize<string & K>}`]: () => T[K];
};
type UserGetters = GetterMethods<Pick<User, "name" | "age">>;
type _b1 = Expect<Equal<UserGetters, { getName: () => string; getAge: () => number }>>;

function makeGetters<T extends object>(obj: T): GetterMethods<T> {
  const out: Record<string, () => unknown> = {};
  for (const key of Object.keys(obj) as (keyof T & string)[]) {
    out[`get${key[0]!.toUpperCase()}${key.slice(1)}`] = () => obj[key];
  }
  return out as GetterMethods<T>;
}
const g = makeGetters({ name: "Ravi", age: 41 });
console.log(g.getName(), g.getAge()); // Output: Ravi 41

// Filtering keys: map unwanted keys to `never`
type OmitByType<T, V> = { [K in keyof T as T[K] extends V ? never : K]: T[K] };
type NoNumbers = OmitByType<User, number>;
type _b2 = Expect<Equal<keyof NoNumbers, "name" | "email">>;

// Remove "private" underscore keys
type Public<T> = { [K in keyof T as K extends `_${string}` ? never : K]: T[K] };
type _b3 = Expect<Equal<keyof Public<{ _secret: 1; visible: 2 }>, "visible">>;

// ─── 4. Template Literal Types ────────────────────────────────────

type Size = "sm" | "md" | "lg";
type Color = "primary" | "danger";
type ButtonClass = `btn-${Size}-${Color}`;  // 6 combinations
const cls: ButtonClass = "btn-lg-danger";
// const bad: ButtonClass = "btn-xl-danger"; // ❌

type HttpMethod = "GET" | "POST" | "DELETE";
type Endpoint = `${HttpMethod} /api/${string}`;
const ep: Endpoint = "POST /api/users";
console.log(cls, ep); // Output: btn-lg-danger POST /api/users

// CSS units
type CssLength = `${number}${"px" | "rem" | "%"}`;
const w: CssLength = "12.5rem";
console.log(w); // Output: 12.5rem

// ─── 5. Intrinsic String Manipulation ─────────────────────────────

type Shout = Uppercase<"hello">;                     // "HELLO"
type EventHandlerName<E extends string> = `on${Capitalize<E>}`;
type _c1 = Expect<Equal<EventHandlerName<"click" | "focus">, "onClick" | "onFocus">>;
type _c2 = Expect<Equal<Shout, "HELLO">>;

// ─── 6. Typed Event Handlers (key remapping + templates) ──────────

type Events = {
  click: { x: number; y: number };
  keydown: { key: string };
};
type HandlerProps<E> = {
  [K in keyof E as `on${Capitalize<string & K>}`]?: (payload: E[K]) => void;
};
const props: HandlerProps<Events> = {
  onClick: ({ x, y }) => console.log(`clicked at ${x},${y}`),
  onKeydown: ({ key }) => console.log(`pressed ${key}`),
};
props.onClick?.({ x: 10, y: 20 }); // Output: clicked at 10,20

// ─── 7. Parsing Strings at the Type Level ─────────────────────────

type Split<S extends string, D extends string> = S extends `${infer Head}${D}${infer Tail}`
  ? [Head, ...Split<Tail, D>]
  : [S];
type _d1 = Expect<Equal<Split<"a.b.c", ".">, ["a", "b", "c"]>>;

type CamelCase<S extends string> = S extends `${infer A}_${infer B}` ? `${A}${Capitalize<CamelCase<B>>}` : S;
type _d2 = Expect<Equal<CamelCase<"created_at_utc">, "createdAtUtc">>;

// DB row (snake_case) → API object (camelCase)
type CamelKeys<T> = { [K in keyof T as CamelCase<string & K>]: T[K] };
type UserRow = { user_id: number; first_name: string; created_at: Date };
type UserDto = CamelKeys<UserRow>;
type _d3 = Expect<Equal<keyof UserDto, "userId" | "firstName" | "createdAt">>;

function toCamel<T extends Record<string, unknown>>(row: T): CamelKeys<T> {
  return Object.fromEntries(
    Object.entries(row).map(([k, v]) => [k.replace(/_(\w)/g, (_, c: string) => c.toUpperCase()), v])
  ) as CamelKeys<T>;
}
const dto = toCamel({ user_id: 1, first_name: "Asha", created_at: new Date(0) });
console.log(dto.firstName, dto.userId); // Output: Asha 1

// ─── 8. Dot-Notation Paths of a Nested Object ─────────────────────

type Paths<T> = T extends object
  ? { [K in keyof T & string]: T[K] extends object ? K | `${K}.${Paths<T[K]>}` : K }[keyof T & string]
  : never;
const settings = { theme: { mode: "dark", accent: "#E6FF00" }, editor: { fontSize: 14 } };
type SettingPath = Paths<typeof settings>;
// "theme" | "theme.mode" | "theme.accent" | "editor" | "editor.fontSize"

function getPath(obj: unknown, path: SettingPath): unknown {
  return path.split(".").reduce<any>((o, k) => o?.[k], obj);
}
console.log(getPath(settings, "theme.accent"), getPath(settings, "editor.fontSize")); // Output: #E6FF00 14
// getPath(settings, "theme.color"); // ❌ not a valid path

export {};
