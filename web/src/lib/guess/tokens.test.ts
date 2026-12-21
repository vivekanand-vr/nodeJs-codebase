import { describe, expect, it } from "vitest";
import { tokenize } from "./tokens";

const kinds = (code: string) => tokenize(code).map((t) => [t.kind, t.text]);

describe("tokenize", () => {
  it("colours the basics and loses no characters", () => {
    const code = `const n = 0x1f + 2.5; // add\nconsole.log("a\\"b", \`t\${n}\`, undefined);`;
    expect(
      tokenize(code)
        .map((t) => t.text)
        .join(""),
    ).toBe(code);
    expect(kinds(`const x = 1;`)).toEqual([["keyword", "const"], ["text", " x = "], ["number", "1"], ["text", ";"]]); // prettier-ignore
    expect(kinds(`// hi\nlet`)).toEqual([
      ["comment", "// hi"],
      ["text", "\n"],
      ["keyword", "let"],
    ]);
    expect(kinds(`f("a")`)).toEqual([
      ["call", "f"],
      ["text", "("],
      ["string", '"a"'],
      ["text", ")"],
    ]);
  });

  it("does not colour inside identifiers or strings", () => {
    expect(kinds("constant = letter")).toEqual([["text", "constant = letter"]]);
    expect(kinds(`"const 1 // x"`)).toEqual([["string", `"const 1 // x"`]]);
    expect(kinds("Number(1)")).toEqual([
      ["call", "Number"],
      ["text", "("],
      ["number", "1"],
      ["text", ")"],
    ]);
  });

  it("treats keywords as case-sensitive and survives unterminated input", () => {
    expect(kinds("New TRUE")).toEqual([["text", "New TRUE"]]);
    expect(
      tokenize(`"unterminated`)
        .map((t) => t.text)
        .join(""),
    ).toBe(`"unterminated`);
    expect(tokenize("")).toEqual([]);
  });
});
