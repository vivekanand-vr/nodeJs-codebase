import { bank } from "./define.ts";

const { q, list } = bank("objects", "objects");

q(
  1,
  `const a = { n: 1 };
const b = a;
b.n = 2;
console.log(a.n);`,
  "2",
  ["1", "undefined", "NaN"],
  "Assigning an object copies the reference, not the object. `a` and `b` are the same object.",
);

q(
  1,
  `const o = { a: 1, b: 2 };
delete o.a;
console.log(o, "a" in o);`,
  "{ b: 2 } false",
  ["{ a: undefined, b: 2 } true", "{ b: 2 } true", "{ a: 1, b: 2 } false"],
  "`delete` removes the property entirely, so `in` no longer finds it.",
);

q(
  1,
  `const o = { a: 1, b: { c: 2 } };
console.log(Object.keys(o), Object.values(o).length);`,
  "[ 'a', 'b' ] 2",
  ["[ 'a', 'b', 'c' ] 3", "[ 'a', 'b' ] 3", "[ 1, 2 ] 2"],
  "`Object.keys` lists the top-level keys only, and `values` returns one value per key.",
);

q(
  1,
  `const o = { x: 1 };
const copy = { ...o, y: 2 };
copy.x = 9;
console.log(o, copy);`,
  "{ x: 1 } { x: 9, y: 2 }",
  ["{ x: 9 } { x: 9, y: 2 }", "{ x: 1 } { x: 1, y: 2 }", "{ x: 1, y: 2 } { x: 9, y: 2 }"],
  "Spread creates a new object, so changing the copy does not affect the original.",
);

q(
  1,
  `const o = { 2: "b", 1: "a", z: "z" };
console.log(Object.keys(o));`,
  "[ '1', '2', 'z' ]",
  ["[ '2', '1', 'z' ]", "[ 'z', '1', '2' ]", "[ 1, 2, 'z' ]"],
  "Integer-like keys come first in ascending order, then string keys in insertion order. Keys are always strings.",
);

q(
  2,
  `const o = { a: { b: 1 } };
const shallow = { ...o };
const deep = structuredClone(o);
o.a.b = 2;
console.log(shallow.a.b, deep.a.b);`,
  "2 1",
  ["1 1", "2 2", "1 2"],
  "A shallow copy still shares the nested object, while `structuredClone` makes an independent deep copy.",
);

q(
  2,
  `const o = Object.freeze({ a: 1, nested: { b: 1 } });
o.a = 2;
o.nested.b = 2;
console.log(o.a, o.nested.b);`,
  "1 2",
  ["2 2", "1 1", "2 1"],
  "`freeze` is shallow. Top-level properties become read-only (silently, in sloppy mode), but nested objects can still change.",
);

q(
  2,
  `const key = "dyn";
const o = { [key + "1"]: 1, [\`\${key}2\`]: 2 };
console.log(o);`,
  "{ dyn1: 1, dyn2: 2 }",
  ["{ key1: 1, key2: 2 }", "{ '[key + \"1\"]': 1 }", "{ dyn: 3 }"],
  "Square brackets in an object literal evaluate an expression and use the result as the key.",
);

q(
  2,
  `console.log(JSON.stringify({ a: undefined, b: () => 1, c: NaN, d: new Date(0), e: [undefined] }));`,
  '{"c":null,"d":"1970-01-01T00:00:00.000Z","e":[null]}',
  ['{"a":null,"b":null,"c":null}', '{"c":"NaN","d":0,"e":[]}', '{"a":undefined,"c":null}'],
  "JSON drops `undefined` and function values in objects, turns them into `null` inside arrays, turns `NaN` into `null`, and writes dates as ISO strings.",
);

q(
  2,
  `const o = { a: 1 };
Object.defineProperty(o, "hidden", { value: 2, enumerable: false });
console.log(Object.keys(o), o.hidden, JSON.stringify(o));`,
  "[ 'a' ] 2 {\"a\":1}",
  ["[ 'a', 'hidden' ] 2 {\"a\":1,\"hidden\":2}", "[ 'a' ] undefined {\"a\":1}", '[ \'a\' ] 2 {"a":1,"hidden":2}'],
  "Non-enumerable properties still exist and can be read, but `keys`, `for…in` and JSON skip them.",
);

q(
  2,
  `const o = { get now() { return ++this.n; }, n: 0 };
console.log(o.now, o.now, Object.keys(o));`,
  "1 2 [ 'now', 'n' ]",
  ["0 1 [ 'n' ]", "1 1 [ 'now', 'n' ]", "1 2 [ 'n' ]"],
  "A getter runs on every access, here incrementing `n`. It is still an enumerable own property, listed in insertion order.",
);

q(
  3,
  `const a = { x: 1 };
const b = { x: 1 };
const m = new Map([[a, "a"]]);
console.log(m.get(b), JSON.stringify(a) === JSON.stringify(b));`,
  "undefined true",
  ["a true", "undefined false", "a false"],
  "Map keys compare by reference, so `b` is a different key. Comparing the JSON strings is equal, but that is a text comparison.",
);

q(
  3,
  `const o = { a: 1 };
const p = Object.assign(o, { b: 2 }, { a: 3 });
console.log(p === o, o);`,
  "true { a: 3, b: 2 }",
  ["false { a: 1 }", "true { a: 1, b: 2 }", "false { a: 3, b: 2 }"],
  "`Object.assign` writes into its first argument and returns it. Later sources overwrite earlier ones.",
);

q(
  3,
  `const o = { toString() { return "obj"; }, valueOf() { return 10; } };
console.log(\`\${o}\`, o + "", o * 2, [o] + "");`,
  "obj 10 20 obj",
  ["obj obj 20 obj", "10 10 20 10", "obj 10 NaN obj"],
  "Template literals use `toString`. `+` and `*` use `valueOf`. Array joining calls `toString` on the items.",
);

q(
  3,
  `const sym = Symbol("id");
const o = { [sym]: 1, a: 2 };
console.log(Object.keys(o), JSON.stringify(o), Object.getOwnPropertySymbols(o).length);`,
  "[ 'a' ] {\"a\":2} 1",
  ["[ 'a', 'Symbol(id)' ] {\"a\":2} 1", '[ \'a\' ] {"a":2,"id":1} 1', "[ 'a' ] {\"a\":2} 0"],
  "Symbol-keyed properties are skipped by `Object.keys`, `for…in` and JSON, but are reachable with `getOwnPropertySymbols`.",
);

/* ── Phase 6 ── */

q(
  1,
  "const o = { a: 1, a: 2 };\nconsole.log(o.a, Object.keys(o).length);",
  "2 1",
  ["1 2", "2 2", "1 1"],
  "A repeated key overwrites the earlier one.",
);
q(
  2,
  "const o = { x: 1 };\nfunction f(p) { p.x = 2; p = { x: 3 }; }\nf(o);\nconsole.log(o.x);",
  "2",
  ["1", "3", "undefined"],
  "The property change is shared, the reassignment is local.",
);
q(
  2,
  'console.log(JSON.stringify({ ...null, ...undefined, ..."hi" }));',
  '{"0":"h","1":"i"}',
  ["{}", '{"hi":"hi"}', "null"],
  "Spreading nullish adds nothing; a string spreads its characters.",
);
q(
  2,
  'const key = "a";\nconst o = { [key + "b"]: 1, key: 2 };\nconsole.log(Object.keys(o).join());',
  "ab,key",
  ["a,b", "ab,a", "key,ab"],
  "Only brackets compute the key.",
);
q(
  3,
  "const a = { valueOf: () => 1 };\nconst b = { valueOf: () => 1 };\nconsole.log(a == b, a == 1, a + b);",
  "false true 2",
  ["true true 2", "false false 2", "false true 11"],
  "Two objects compare by identity but convert in arithmetic.",
);

export default list;
