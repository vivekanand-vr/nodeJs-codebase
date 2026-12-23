import { bank } from "./define.ts";

const { lesson, list } = bank("typescript", true);
export default list;
let q;

q = lesson("ts-basics/types");
q.l(
  1,
  "Which line has a type error?",
  `
let count: number = 1;
count = 2;
count = "three";`,
  3,
  "A string is not assignable to a number.",
);
q.s(
  1,
  "Which type would you choose for a value you must check before using?",
  ["unknown", "any", "never", "void"],
  "`unknown` forces narrowing; `any` switches checking off.",
);
q.t(1, "TypeScript types are removed before the code runs.", true, "They exist only at compile time.");

q = lesson("ts-basics/union-types");
q.f(
  1,
  "Allow a string or a number.",
  `
let id: string ___ number = 1;
id = "a1";`,
  ["|", "&", ",", "or"],
  "`|` builds a union.",
);
q.l(
  2,
  "Which line has a type error?",
  `
function len(v: string | number) {
  if (typeof v === "string") return v.length;
  return v.length;
}`,
  3,
  "After the string check only `number` remains, which has no `length`.",
);
q.s(
  2,
  "Which members can you use on `A | B` without narrowing?",
  ["Those common to both", "All members of both", "Only A's", "None"],
  "Only shared members are safe.",
);

q = lesson("ts-basics/arrays");
q.f(
  1,
  "Type an array of numbers.",
  `
const scores: ___ = [1, 2, 3];`,
  ["number[]", "[number]", "Array", "numbers"],
  "`[number]` is a tuple with exactly one element.",
);
q.l(
  2,
  "Which line has a type error?",
  `
const pair: [string, number] = ["a", 1];
const name: string = pair[0];
const age: string = pair[1];`,
  3,
  "Each tuple position has its own type.",
);
q.t(2, "`readonly number[]` has no `push` method.", true, "Mutating methods are removed from the type.");

q = lesson("ts-basics/interfaces");
q.l(
  1,
  "Which line has a type error?",
  `
interface User { name: string; age?: number }
const a: User = { name: "Ann" };
const b: User = { age: 3 };`,
  3,
  "`name` is required; `age` is optional.",
);
q.f(
  2,
  "Stop `id` from being reassigned.",
  `
interface Item { ___ id: number }
const item: Item = { id: 1 };`,
  ["readonly", "const", "final", "private"],
  "`readonly` is the property modifier.",
);
q.t(2, "Declaring the same interface twice merges the members.", true, "This is declaration merging.");

q = lesson("ts-basics/functions");
q.l(
  1,
  "Which line has a type error?",
  `
function greet(name: string, title?: string) { return name; }
greet("Ann");
greet("Ann", "Dr");
greet();`,
  4,
  "`name` is a required parameter.",
);
q.f(
  2,
  "Declare that the function returns nothing useful.",
  `
function log(msg: string): ___ {
  console.log(msg);
}`,
  ["void", "never", "null", "object"],
  "`never` means the function cannot return at all.",
);
q.s(
  2,
  "What is the return type of a function that always throws?",
  ["never", "void", "undefined", "Error"],
  "It never produces a value.",
);

q = lesson("ts-basics/enums");
q.s(2, "What does this print?", ["1", "0", "B", "undefined"], "Numeric enums count up from 0.", {
  code: `
enum E { A, B }
console.log(E.B);`,
  prints: "1",
});
q.t(2, "Regular enums produce JavaScript code at runtime.", true, "Unlike most type syntax, an enum emits an object.");
q.s(
  2,
  "Which is a lighter alternative to an enum?",
  ["A union of string literals", "A namespace", "A class", "any"],
  "Literal unions have no runtime cost.",
);

q = lesson("ts-intermediate/type-narrowing");
q.f(
  2,
  "Narrow to the `Fish` type.",
  `
type Fish = { swim(): void };
type Bird = { fly(): void };
function move(a: Fish | Bird) {
  if (___) a.swim();
}`,
  ['"swim" in a', 'typeof a === "Fish"', "a instanceof Fish", "a.swim"],
  "The `in` operator narrows by property. Types don't exist at runtime, so `instanceof Fish` cannot work.",
);
q.m(
  2,
  "Which narrow a union?",
  ["typeof", "instanceof", "in", "a discriminant check"],
  ["a type assertion on its own", "a comment"],
  "The compiler follows these runtime checks.",
);
q.f(
  3,
  "Write a type guard.",
  `
function isString(v: unknown): ___ {
  return typeof v === "string";
}
declare const x: unknown;
if (isString(x)) x.toUpperCase();`,
  ["v is string", "boolean", "string", "asserts v"],
  "A type predicate tells the compiler what a true result means.",
);

q = lesson("ts-intermediate/never-and-unknown");
q.l(
  2,
  "Which line has a type error?",
  `
let a: any = 1;
let u: unknown = 1;
a.foo();
u.foo();`,
  4,
  "`unknown` must be narrowed before use.",
);
q.s(
  3,
  "What is `never` used for in a switch's default case?",
  ["Catching unhandled union members at compile time", "Ignoring errors", "Returning null", "Disabling checks"],
  "If a case is missed, the value is not assignable to never.",
);
q.t(2, "Every type is assignable to `unknown`.", true, "It is the top type.");

q = lesson("ts-intermediate/union-vs-intersection");
q.f(
  2,
  "Require both sets of properties.",
  `
type A = { a: number };
type B = { b: number };
const both: A ___ B = { a: 1, b: 2 };
const sum = both.a + both.b;`,
  ["&", "|", ",", "+"],
  "An intersection has all members of both.",
);
q.s(3, "What is `string & number`?", ["never", "string", "number", "string | number"], "No value is both.");
q.p(
  2,
  "Match each type operator with its meaning.",
  [
    ["A | B", "Either type"],
    ["A & B", "Both at once"],
    ["keyof A", "The property names of A"],
  ],
  "Unions widen the values, intersections add requirements.",
);

q = lesson("ts-intermediate/types-vs-interfaces");
q.m(
  2,
  "What can a type alias do that an interface cannot?",
  ["Name a union", "Name a tuple"],
  ["Describe an object shape", "Be implemented by a class"],
  "Both handle object shapes.",
);
q.t(
  2,
  "A class can `implements` a type alias of an object shape.",
  true,
  "It works as long as the alias is not a union.",
);
q.s(
  2,
  "Which one supports declaration merging?",
  ["interface", "type", "Both", "Neither"],
  "A duplicate type alias is an error.",
);

q = lesson("ts-intermediate/classes");
q.l(
  2,
  "Which line has a type error?",
  `
class Account {
  private balance = 0;
}
const acc = new Account();
acc.balance = 10;`,
  5,
  "`private` members are only accessible inside the class.",
);
q.f(
  2,
  "Declare and assign a field from the constructor parameter.",
  `
class User {
  constructor(___ name: string) {}
}
new User("Ann").name;`,
  ["public", "readonly private", "this.", "var"],
  "A visibility modifier on a parameter creates the property.",
);
q.t(2, "An abstract class cannot be instantiated directly.", true, "Only subclasses can.");

q = lesson("ts-intermediate/objects");
q.l(
  2,
  "Which line has a type error?",
  `
type P = { x: number };
const loose = { x: 1, y: 2 };
const a: P = loose;
const b: P = { x: 1, y: 2 };`,
  4,
  "Excess property checks apply to object literals only.",
);
q.f(
  2,
  "Allow any string key with number values.",
  `
const scores: ___<string, number> = { ann: 1 };
scores.bo = 2;`,
  ["Record", "Map", "Pick", "Object"],
  "`Record<K, V>` describes a dictionary object.",
);
q.t(
  2,
  "TypeScript uses structural typing: shape matters, not the type's name.",
  true,
  "Two types with the same shape are compatible.",
);

q = lesson("ts-advanced-types/generics-deep-dive");
q.f(
  2,
  "Keep the argument's type in the result.",
  `
function first<T>(list: T[]): ___ {
  return list[0];
}
const n: number = first([1, 2]);`,
  ["T", "unknown", "any[]", "object"],
  "Returning `T` preserves the element type.",
);
q.l(
  3,
  "Which line has a type error?",
  `
function size<T extends { length: number }>(v: T) { return v.length; }
size("abc");
size([1]);
size(5);`,
  4,
  "A number has no `length`, so it violates the constraint.",
);
q.t(2, "Generic type arguments can usually be inferred from the arguments.", true, "You rarely need to write them.");

q = lesson("ts-advanced-types/keyof-typeof-indexed-access");
q.f(
  3,
  "Derive the key union from the object.",
  `
const colors = { red: "#f00", blue: "#00f" };
type Color = ___;
const c: Color = "red";`,
  ["keyof typeof colors", "typeof colors", "keyof colors", "colors[number]"],
  "`typeof` gets the object's type and `keyof` its keys.",
);
q.l(
  3,
  "Which line has a type error?",
  `
type User = { id: number; name: string };
const a: User["id"] = 1;
const b: User["name"] = 2;`,
  3,
  '`User["name"]` is string.',
);
q.s(
  3,
  'For `const xs = ["a", "b"] as const`, what is `(typeof xs)[number]`?',
  ['"a" | "b"', "string", "number", "string[]"],
  "Indexing by number gives the union of element types.",
);

q = lesson("ts-advanced-types/conditional-types-and-infer");
q.s(
  3,
  "Given `type E<T> = T extends (infer U)[] ? U : T`, what is `E<string[]>`?",
  ["string", "string[]", "never", "unknown"],
  "`infer U` captures the element type.",
);
q.s(
  3,
  "Given `type N<T> = T extends null ? never : T`, what is `N<string | null>`?",
  ["string", "null", "never", "string | null"],
  "Conditional types distribute over unions.",
);
q.f(
  3,
  "Extract the resolved value type.",
  `
type Unwrap<T> = T extends Promise<___ V> ? V : T;
const n: Unwrap<Promise<number>> = 1;`,
  ["infer", "typeof", "keyof", "extends"],
  "`infer` introduces a type variable inside the condition.",
);

q = lesson("ts-advanced-types/mapped-and-template-literal-types");
q.f(
  3,
  "Make every property optional.",
  `
type Opt<T> = { [K in keyof T]___: T[K] };
const a: Opt<{ x: number }> = {};`,
  ["?", "!", "-?", "*"],
  "The `?` modifier makes mapped properties optional.",
);
q.s(
  3,
  'What is `` `on${Capitalize<"click">}` `` as a type?',
  ['"onClick"', '"onclick"', "string", '"ClickOn"'],
  "Template literal types build new string types.",
);
q.l(
  3,
  "Which line has a type error?",
  `
type Size = \`\${number}px\`;
const a: Size = "10px";
const b: Size = "large";`,
  3,
  '"large" does not match the pattern.',
);

q = lesson("ts-advanced-types/utility-types-complete");
q.p(
  2,
  "Match each utility type with its effect.",
  [
    ["Partial<T>", "All properties optional"],
    ["Required<T>", "All properties required"],
    ["Pick<T, K>", "Only the listed keys"],
    ["Omit<T, K>", "All but the listed keys"],
  ],
  "These are built-in mapped types.",
);
q.p(
  2,
  "Match each utility type with its result.",
  [
    ['Exclude<"a" | "b", "a">', '"b"'],
    ['Extract<"a" | "b", "a">', '"a"'],
    ["NonNullable<string | null>", "string"],
    ["ReturnType<() => number>", "number"],
  ],
  "These work on unions and function types.",
);
q.f(
  2,
  "Allow updating any subset of the fields.",
  `
type User = { name: string; age: number };
function update(patch: ___<User>) {}
update({ age: 3 });`,
  ["Partial", "Required", "Readonly", "Array"],
  "`Partial` makes every property optional.",
);

q = lesson("ts-in-practice/satisfies-assertions-branded-types");
q.f(
  3,
  "Check the shape but keep the precise type.",
  `
const palette = { main: "#fff" } ___ Record<string, string | number[]>;
palette.main.toUpperCase();`,
  ["satisfies", "as", "extends", "is"],
  "`satisfies` validates without widening; `as` would make `main` a union.",
);
q.t(
  2,
  "`value as string` converts the value to a string at runtime.",
  false,
  "An assertion changes only the compiler's view.",
);
q.s(
  3,
  "What are branded types for?",
  ["Keeping same-shaped values from being mixed up", "Faster code", "Runtime validation", "Private fields"],
  "A brand makes `UserId` and `OrderId` incompatible.",
);

q = lesson("ts-in-practice/declaration-files-and-augmentation");
q.s(
  2,
  "What is in a `.d.ts` file?",
  ["Type declarations only", "Compiled JavaScript", "Tests", "Runtime configuration"],
  "It describes code that exists elsewhere.",
);
q.f(
  2,
  "Describe a global that a script tag provides.",
  `
___ const VERSION: string;
const v: string = VERSION;`,
  ["declare", "export", "extern", "global"],
  "`declare` states that a value exists without emitting code.",
);
q.t(
  3,
  "You can add properties to an existing interface from another module by augmenting it.",
  true,
  "Declaration merging enables this.",
);

q = lesson("ts-in-practice/tsconfig-and-strictness");
q.m(
  2,
  "Which checks does `strict` turn on?",
  ["strictNullChecks", "noImplicitAny"],
  ["noUnusedLocals", "allowJs"],
  "The others are separate options.",
);
q.s(
  2,
  "What does `strictNullChecks` do?",
  ["null and undefined must be handled explicitly", "Bans null", "Removes undefined at runtime", "Checks array bounds"],
  "They stop being assignable to every type.",
);
q.t(2, "`noEmit` type-checks without writing JavaScript files.", true, "Useful when a bundler does the compiling.");

q = lesson("ts-in-practice/decorators");
q.s(
  3,
  "What is a decorator?",
  ["A function applied to a class or member with @", "A CSS helper", "A type alias", "A comment"],
  "It can observe or replace what it decorates.",
);
q.t(
  3,
  "Decorators run when the class is defined, not on each instance creation.",
  true,
  "They apply at definition time.",
);
q.p(
  3,
  "Match each decorator target with a typical use.",
  [
    ["Method", "Logging calls"],
    ["Class", "Registering a service"],
    ["Field", "Validation metadata"],
  ],
  "Frameworks use all three.",
);

q = lesson("ts-in-practice/typescript-with-node-and-express");
q.s(
  2,
  "Which package gives TypeScript the types for Node built-ins?",
  ["@types/node", "node-types", "typescript-node", "ts-node"],
  "DefinitelyTyped publishes it.",
);
q.t(2, "Typing `req.body` also validates the incoming data.", false, "Types vanish at runtime; validate with code.");
q.m(
  2,
  "Good practice for a typed Express API?",
  ["Validate input at the boundary", "Define types for request and response"],
  ["Cast everything to any", "Turn strict off"],
  "Trust types only after validation.",
);

q = lesson("type-challenges/type-challenges");
q.f(
  3,
  "Get the first element type of a tuple.",
  `
type First<T extends unknown[]> = T extends [infer H, ...unknown[]] ? ___ : never;
const a: First<[1, 2]> = 1;`,
  ["H", "T", "unknown[]", "never"],
  "`H` is inferred as the head.",
);
q.f(
  3,
  "Make all properties readonly.",
  `
type RO<T> = { ___ [K in keyof T]: T[K] };
const a: RO<{ x: number }> = { x: 1 };
const n: number = a.x;`,
  ["readonly", "const", "final", "static"],
  "The modifier precedes the key.",
);
q.s(
  3,
  'What is `Length<[1, 2, 3]>` for `type Length<T extends unknown[]> = T["length"]`?',
  ["3", "number", "2", "never"],
  "Tuples have literal lengths.",
);
