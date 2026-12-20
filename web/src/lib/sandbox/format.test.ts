import { format as nodeFormat, inspect as nodeInspect } from "node:util";
import { describe, expect, it } from "vitest";
import { formatLog, inspect } from "./format";

function argumentsOf(a: unknown, b: unknown) {
  void [a, b];
  return arguments; // eslint-disable-line prefer-rest-params
}

/* Values whose Node rendering the sandbox must reproduce exactly. */
function cases(): [string, unknown][] {
  const circular: Record<string, unknown> = { name: "root" };
  circular.self = circular;
  const circArr: unknown[] = [1];
  circArr.push(circArr);
  const twoRefs: Record<string, unknown> = { a: {}, b: {} };
  (twoRefs.a as Record<string, unknown>).back = twoRefs;
  (twoRefs.b as Record<string, unknown>).self = twoRefs.b;

  class Person {
    constructor(
      public name: string,
      public age: number,
    ) {}
  }
  class Empty {}
  class Animal {}
  class Dog extends Animal {
    sound = "woof";
  }
  class Tagged {
    get [Symbol.toStringTag]() {
      return "Custom";
    }
  }
  function named() {}
  const anon = [() => {}][0];
  const withProps = Object.assign(function helper() {}, { version: 2 });
  const nullProto = Object.assign(Object.create(null), { a: 1 });
  const sparse = [1, , 3];
  const holes = new Array(5);
  holes[2] = "x";
  const arrWithKey = Object.assign([1, 2], { extra: true });
  const getters = {
    get only() {
      return 1;
    },
    get both() {
      return 1;
    },
    set both(_v) {},
    set setter(_v: number) {},
  };
  const sym = Symbol("id");
  const big = Array.from({ length: 120 }, (_, i) => i);
  const words = ["apple", "banana", "cherry", "dragonfruit", "elderberry", "fig", "grape", "honeydew"];
  const nums = Array.from({ length: 26 }, (_, i) => i * 37);
  const mixed = [1, "two", { three: 3 }, [4], null, undefined, true, 8n];

  return [
    ["string", "hello"],
    ["string with '", "it's"],
    ["string with both quotes", `it's "x"`],
    ["string with all quotes", 'it\'s "x" `y`'],
    ["escapes", "a\nb\tc\\d"],
    ["long string", "x".repeat(100)],
    [
      "multiline long string",
      "line one is fairly long\nline two is also fairly long\nand a third line to push it over",
    ],
    ["empty string", ""],
    ["number", 42],
    ["negative zero", -0],
    ["NaN", NaN],
    ["Infinity", -Infinity],
    ["float", 0.1 + 0.2],
    ["big number", 1e21],
    ["bigint", 123n],
    ["boolean", false],
    ["null", null],
    ["undefined", undefined],
    ["symbol", Symbol("desc")],
    ["symbol empty", Symbol()],
    ["symbol with space", Symbol("my desc")],
    ["well-known symbol", Symbol.iterator],
    ["empty object", {}],
    ["empty array", []],
    ["simple object", { a: 1, b: "two", c: true }],
    ["nested object", { user: { name: "Ann", address: { city: "Pune", geo: { lat: 1, lng: 2 } } } }],
    ["deep array", [1, [2, [3, [4, [5]]]]]],
    ["quoted keys", { "my-key": 1, "1": "one", valid_key: 2, "with space": 3, $dollar: 4 }],
    ["symbol key", { [sym]: "value", normal: 1 }],
    [
      "array of objects",
      [
        { id: 1, name: "a" },
        { id: 2, name: "b" },
      ],
    ],
    ["long object", { alpha: "aaaaaaaaaa", beta: "bbbbbbbbbb", gamma: "cccccccccc", delta: "dddddddddd", epsilon: 1 }],
    ["numbers grouped", nums],
    ["words grouped", words],
    ["mixed array", mixed],
    ["array > 100", big],
    ["array 7 short", [1, 2, 3, 4, 5, 6, 7]],
    ["array 6", [1, 2, 3, 4, 5, 6]],
    ["sparse", sparse],
    ["holes", holes],
    ["array with key", arrWithKey],
    ["circular", circular],
    ["circular array", circArr],
    ["two refs", twoRefs],
    ["class instance", new Person("Ann", 30)],
    ["empty class instance", new Empty()],
    ["subclass instance", new Dog()],
    ["tagged instance", new Tagged()],
    ["class", Person],
    ["subclass", Dog],
    ["anonymous class", class {}],
    ["function", named],
    ["anonymous function", anon],
    ["arrow", (x: number) => x],
    ["async function", async function load() {}],
    ["generator", function* gen() {}],
    ["async generator", async function* agen() {}],
    ["function with props", withProps],
    ["builtin function", Math.max],
    ["null prototype", nullProto],
    ["empty null prototype", Object.create(null)],
    ["getters", getters],
    ["date", new Date(Date.UTC(2024, 0, 15, 10, 30))],
    ["invalid date", new Date(NaN)],
    ["regexp", /ab+c/gi],
    [
      "map",
      new Map<unknown, unknown>([
        ["a", 1],
        [{ k: 1 }, [1, 2]],
      ]),
    ],
    ["empty map", new Map()],
    ["set", new Set([1, "two", { three: 3 }])],
    ["empty set", new Set()],
    ["nested map in object", { cache: new Map([["x", new Set([1])]]) }],
    ["weakmap", new WeakMap()],
    ["weakset", new WeakSet()],
    ["typed array", new Uint8Array([1, 2, 3])],
    ["float array", new Float64Array([1.5, -0])],
    ["bigint array", new BigInt64Array([1n, 2n])],
    ["array buffer", new Uint8Array([1, 255]).buffer],
    ["boxed number", new Number(3)],
    ["boxed string", new String("abc")],
    ["boxed boolean", new Boolean(false)],
    ["object with function values", { fn: named, arrow: () => 1, method() {} }],
    [
      "object with nested arrays",
      {
        matrix: [
          [1, 2],
          [3, 4],
        ],
        list: [],
      },
    ],
    ["object depth limit", { a: { b: { c: { d: { e: 1 } } } } }],
    ["array depth limit", [[[[["deep"]]]]]],
    ["object with undefined", { a: undefined, b: null }],
    ["array of arrays (entries)", Object.entries({ a: 1, b: 2, c: 3 })],
    ["generator object", (function* g() {})()],
    ["arguments", argumentsOf(1, "a")],
    ["object with many keys", Object.fromEntries(Array.from({ length: 30 }, (_, i) => [`k${i}`, i]))],
    ["array of long strings", ["a long string number one", "a long string number two", "a long string number three"]],
    ["array of 26 letters", "abcdefghijklmnopqrstuvwxyz".split("")],
    ["object values mixed", { str: "s", num: 1, bool: false, nil: null, undef: undefined, sym: Symbol("s"), big: 1n }],
    ["frozen", Object.freeze({ a: 1 })],
    [
      "json-like config",
      { server: { port: 3000, host: "localhost" }, db: { url: "postgres://x", pool: { min: 2, max: 10 } } },
    ],
  ];
}

describe("inspect matches node:util.inspect", () => {
  it.each(cases())("%s", (_name, value) => {
    expect(inspect(value)).toBe(nodeInspect(value));
  });
});

describe("formatLog matches node:util.format (console.log)", () => {
  const argSets: unknown[][] = [
    ["plain"],
    ["a", "b", 1, true],
    ["%s is %d years", "Ann", 30],
    ["%i / %f", 3.9, "2.5"],
    ["%j", { a: [1, 2] }],
    ["%o", { a: { b: { c: { d: 1 } } } }],
    ["%O", { a: 1 }],
    ["%s", { a: 1, b: { c: 2 } }],
    ["%s", [1, 2, 3]],
    ["%s", null],
    ["%s", Symbol("x")],
    ["100%", 1],
    ["%% literal %s", "x"],
    ["%c styled", "color: red"],
    ["missing %s %s", "one"],
    [{ a: 1 }, "str", [1]],
    [1, 2, 3],
    [-0, 0],
    ["value:", undefined, null],
    [new Map([[1, 2]]), new Set(["a"])],
  ];
  it.each(argSets.map((args) => [nodeFormat(...args), args] as const))("%s", (expected, args) => {
    expect(formatLog(args)).toBe(expected);
  });
});

describe("sandbox-only hooks", () => {
  it("renders promise state from the lookup", () => {
    const p = Promise.resolve(42);
    expect(inspect(p, { promiseState: () => ({ state: "fulfilled", value: 42 }) })).toBe("Promise { 42 }");
    expect(inspect(p)).toBe("Promise { <pending> }");
    expect(inspect(p, { promiseState: () => ({ state: "rejected", reason: "no" }) })).toBe(
      "Promise { <rejected> 'no' }",
    );
  });

  it("renders errors as a header plus the frames it is given", () => {
    const err = Object.assign(new TypeError("bad input"), { code: "E_BAD" });
    expect(inspect(err)).toBe("[TypeError: bad input] { code: 'E_BAD' }");
    expect(inspect(new Error("x"), { errorFrames: () => ["    at main (line 3)"] })).toBe(
      "Error: x\n    at main (line 3)",
    );
    class ValidationError extends Error {
      constructor(msg: string) {
        super(msg);
        this.name = "ValidationError";
      }
    }
    expect(inspect(new ValidationError("nope"))).toBe("[ValidationError: nope]");
    expect(inspect({ err: new Error("inner") })).toBe("{ err: [Error: inner] }");
    expect(inspect(new Error("outer", { cause: new Error("root") }))).toBe("[Error: outer] { [cause]: [Error: root] }");
  });
});
