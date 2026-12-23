import { describe, expect, it } from "vitest";
import { buildSectionPrograms } from "./runnable";

const H = (n: number, t: string) => `// ─── ${n}. ${t} ───────────────`;
const visible = (program: string) =>
  program
    .split("\n")
    .map((l, i) => [i + 1, l] as const)
    .filter(([, l]) => l.trim())
    .map(([i, l]) => `${i}: ${l.trim()}`);

describe("buildSectionPrograms", () => {
  it("keeps setup, borrows earlier declarations and blanks unrelated code (line numbers intact)", () => {
    const src = [
      "/* header */", //1
      "const base = 10;", //2
      H(1, "One"), //3
      "const user = { name: 'Ann' };", //4
      "console.log('one');", //5
      H(2, "Two"), //6
      "const other = 1;", //7
      "console.log(user.name, base); // Output: Ann 10", //8
    ].join("\n");
    const p = buildSectionPrograms(src, "js").get(2)!.run!;
    expect(visible(p.program)).toEqual([
      "2: const base = 10;",
      "4: const user = { name: 'Ann' };",
      "7: const other = 1;",
      "8: console.log(user.name, base); // Output: Ann 10",
    ]);
    expect(p).toMatchObject({ start: 7, end: 8, deps: [1], muted: [[1, 6]] });
  });

  it("keeps an async main() wrapper and the call that starts it", () => {
    const src = [
      "async function main() {", //1
      `  ${H(1, "A")}`, //2
      "  const a = 1;", //3
      "  console.log(a);", //4
      `  ${H(2, "B")}`, //5
      "  console.log('b');", //6
      "}", //7
      "main();", //8
    ].join("\n");
    const p = buildSectionPrograms(src, "js").get(1)!.run!;
    expect(visible(p.program)).toEqual([
      "1: async function main() {",
      "3: const a = 1;",
      "4: console.log(a);",
      "7: }",
      "8: main();",
    ]);
  });

  it("runs the quiet setup statements of a section it borrows from", () => {
    const src = [
      H(1, "Registry"),
      "const routes = [];",
      "function route(p) { routes.push(p); }",
      "route('/a');",
      "console.log('registered');",
      H(2, "Use"),
      "console.log(routes);",
    ].join("\n");
    const lines = visible(buildSectionPrograms(src, "js").get(2)!.run!.program);
    expect(lines).toContain("4: route('/a');");
    expect(lines).not.toContain("5: console.log('registered');");
  });

  it("pulls in prototype patches for methods it calls", () => {
    const src = [H(1, "Polyfill"), "Array.prototype.myMap = function (f) { return this.map(f); };", H(2, "Use"), "console.log([1].myMap((x) => x));"].join("\n"); // prettier-ignore
    expect(buildSectionPrograms(src, "js").get(2)!.run!.deps).toEqual([1]);
  });

  it("keeps a block comment whole when code shares its first line", () => {
    const src = [H(1, "A"), "const a = 1; /* note", "   more */", "console.log('x');", H(2, "B"), "console.log(a);"].join("\n"); // prettier-ignore
    const program = buildSectionPrograms(src, "js").get(2)!.run!.program;
    expect(program).toContain("const a = 1; /* note\n   more */");
  });

  it.each([
    ["node", "const { Worker } = require('node:worker_threads');"],
    ["node", "const net = require('net');"],
    ["node", "require.resolve('fs');"],
    ["module", "const m = await import('./x.mjs');"],
    ["module", "import { x } from './local';"],
  ])("marks %s-only code as view-only: %s", (reason, code) => {
    const r = buildSectionPrograms(`${H(1, "X")}\n${code}`, "js").get(1)!;
    expect(r).toMatchObject({ viewOnly: reason, run: null });
  });

  it.each(["const fs = require('fs');", "process.nextTick(() => {});", "import { readFile } from 'node:fs/promises';"])(
    "runs simulated Node code on the shim: %s",
    (code) => {
      const r = buildSectionPrograms(`${H(1, "X")}\n${code}`, "js").get(1)!;
      expect(r.run?.node).toBe(true);
    },
  );

  it("runs page code in the preview, with the setup loops it depends on", () => {
    const src = [H(1, "Build"), "const list = document.createElement('ul');", "for (const t of ['a']) list.append(t);", "console.log('built');", H(2, "Use"), "console.log(list.children.length);"].join("\n"); // prettier-ignore
    const { run } = buildSectionPrograms(src, "js").get(2)!;
    expect(run!.dom).toBe(true);
    expect(run!.program).toContain("list.append(t)");
    expect(run!.program).not.toContain("built");
  });

  it("drops a top-level require the section never uses", () => {
    const src = ["const zlib = require('node:zlib');", "const a = 1;", H(1, "A"), "console.log(a);"].join("\n");
    expect(buildSectionPrograms(src, "js").get(1)!.run!.program).not.toContain("zlib");
  });

  it("ignores Node/DOM words in comments", () => {
    const r = buildSectionPrograms(`${H(1, "X")}\n// in Node you'd use process.env\nconsole.log(1);`, "js").get(1)!;
    expect(r.viewOnly).toBeNull();
  });

  it("marks decorators and runtime namespaces as needing the TS compiler", () => {
    expect(buildSectionPrograms(`${H(1, "X")}\n@sealed class A {}`, "ts").get(1)!.viewOnly).toBe("ts-compiler");
    expect(buildSectionPrograms(`${H(1, "X")}\nnamespace N { export const a = 1; }`, "ts").get(1)!.viewOnly).toBe("ts-compiler"); // prettier-ignore
    expect(buildSectionPrograms(`${H(1, "X")}\nnamespace N { export type A = 1; }`, "ts").get(1)!.viewOnly).toBeNull();
  });

  it("treats a file without numbered sections as one section", () => {
    const r = buildSectionPrograms("const x = 1;\nconsole.log(x);", "js").get(1)!.run!;
    expect(r).toMatchObject({ start: 1, end: 2, muted: [] });
  });
});
