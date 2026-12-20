import { describe, expect, it } from "vitest";
import { dedent, parseLessonSource, parseTheory, prettyTitle } from "./parse-lesson";

const lesson = `/*
 * ============================================================
 *  CH 03 - Numbers, Math & BigInt
 * ============================================================
 *
 *  THEORY:
 *  -------
 *  JS has ONE number type for integers and decimals:
 *  a 64-bit IEEE-754 float.
 *
 *  USEFUL CONSTANTS:
 *  ┌────────────┬──────┐
 *  │ EPSILON    │ tiny │
 *  └────────────┴──────┘
 *
 *  KEY POINTS:
 *  - Never compare floats with ===
 *    (use an epsilon tolerance).
 *  - toFixed() returns a STRING.
 *      - nested detail
 * ============================================================
 */

const app = document.getElementById("app");

// ─── 1. FLOAT QUIRKS ─────────────────────────────────────────
console.log(0.1 + 0.2); // Output: 0.30000000000000004

async function main() {
  // ─── 2. BIG INTEGERS ─────────────────────────────────────────────
  console.log(2n ** 64n); // Output: 18446744073709551616n
}

/*
 * ============================================================
 *  CONCLUSION / KEY TAKEAWAYS
 * ============================================================
 *  1. Floats are approximations.
 *  2. Use BigInt for huge integers.
 */
export {};
`;

describe("parseLessonSource", () => {
  const parsed = parseLessonSource(lesson);

  it("reads chapter and title from the header", () => {
    expect(parsed.chapter).toBe("CH 03");
    expect(parsed.title).toBe("Numbers, Math & BigInt");
  });

  it("splits theory into headed blocks with paragraphs, tables and nested lists", () => {
    expect(parsed.theory.map((b) => b.heading)).toEqual(["THEORY", "USEFUL CONSTANTS", "KEY POINTS"]);
    expect(parsed.theory[0].chunks).toEqual([
      { type: "p", text: "JS has ONE number type for integers and decimals: a 64-bit IEEE-754 float." },
    ]);
    expect(parsed.theory[1].chunks[0]).toMatchObject({ type: "table" });
    expect(parsed.theory[2].chunks).toEqual([
      {
        type: "list",
        ordered: false,
        items: [
          { text: "Never compare floats with === (use an epsilon tolerance).", sub: [] },
          { text: "toFixed() returns a STRING.", sub: ["nested detail"] },
        ],
      },
    ]);
  });

  it("finds numbered sections, including ones indented inside main()", () => {
    expect(parsed.sections.map((s) => [s.n, s.title])).toEqual([
      [1, "Float Quirks"],
      [2, "Big Integers"],
    ]);
    expect(parsed.sections[1].code).toContain("console.log(2n ** 64n)");
  });

  it("keeps code before the first section as a preamble and drops `export {}`", () => {
    expect(parsed.preamble).toBe('const app = document.getElementById("app");');
    expect(parsed.sections.some((s) => s.code.includes("export {}"))).toBe(false);
  });

  it("extracts the trailing conclusion and counts // Output comments", () => {
    expect(parsed.conclusion[0].chunks[0]).toMatchObject({ type: "list", ordered: true });
    expect(parsed.sections.at(-1)!.code).not.toContain("CONCLUSION");
    expect(parsed.outputComments).toBe(2);
  });
});

describe("other header styles", () => {
  it("handles `// ====` banner headers (interview snippets)", () => {
    const p = parseLessonSource(
      "// ====================\n// JavaScript Interview Practice - File 1: Closures & Scope\n// ====================\n\n// ─── 1. Classic Loop ───\nfor (;;) break;\n",
    );
    expect(p.title).toBe("Closures & Scope");
    expect(p.sections).toHaveLength(1);
  });

  it("handles files with no header and no sections (whole file is the preamble)", () => {
    const p = parseLessonSource("const http = require('http');\nhttp.createServer();\n");
    expect(p.title).toBeNull();
    expect(p.sections).toEqual([]);
    expect(p.preamble).toContain("createServer");
  });

  it("handles `/* ====` TypeScript-style headers with an em dash", () => {
    const p = parseLessonSource(
      "/* =====\n * CH 02 — TypeScript Union Types\n * =====\n *\n * WHAT IS A UNION TYPE?\n *   A | B\n * ===== */\n",
    );
    expect(p).toMatchObject({ chapter: "CH 02", title: "TypeScript Union Types" });
    expect(p.theory[0].heading).toBe("WHAT IS A UNION TYPE?");
  });
});

describe("parseTheory heading detection", () => {
  const headings = (lines: string[]) => parseTheory(lines).map((b) => b.heading);

  it("accepts caps labels with parentheses, a short mixed-case token, or an em-dash description", () => {
    expect(headings(["PRIMITIVE TYPES (immutable, stored by value):", "x"])).toEqual([
      "PRIMITIVE TYPES (immutable, stored by value)",
    ]);
    expect(headings(["TWO WAYS TO CHECK FOR NaN:", "x"])).toEqual(["TWO WAYS TO CHECK FOR NaN"]);
    expect(headings(["MAPPED TYPES — loop over keys to build a new object type", "x"])).toEqual([
      "MAPPED TYPES — loop over keys to build a new object type",
    ]);
  });

  it("does not treat list items, sentences or tables as headings", () => {
    expect(headings(["- KEY: value", "Output: something", "│ A │ B │"])).toEqual([null]);
  });

  it("merges box diagrams separated by arrow lines into one block", () => {
    const blocks = parseTheory(["┌─┐", "│A│", "└─┘", "    ↓ (then)", "┌─┐", "│B│", "└─┘"]);
    expect(blocks[0].chunks).toHaveLength(1);
    expect(blocks[0].chunks[0]).toMatchObject({ type: "table" });
  });
});

describe("helpers", () => {
  it("prettyTitle title-cases ALL-CAPS words but keeps acronyms and code-ish words", () => {
    expect(prettyTitle("MAP AND SET ITERATORS")).toBe("Map and Set Iterators");
    expect(prettyTitle("valueOf() TAKES PRECEDENCE TO toString()")).toBe("valueOf() Takes Precedence to toString()");
    expect(prettyTitle("JSON AND THE DOM API")).toBe("JSON and the DOM API");
  });

  it("dedent removes common indentation and blank edges", () => {
    expect(dedent("\n    a\n      b\n\n")).toBe("a\n  b");
  });
});
