import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { parseBoxTables } from "./box-table";
import { parseLessonSource } from "./parse-lesson";

const root = join(__dirname, "../../../..");
const chunks = readdirSync(root)
  .filter((d) => d.startsWith("Module_") && !d.startsWith("Module_04"))
  .flatMap((dir) =>
    readdirSync(join(root, dir))
      .filter((f) => /\.(js|ts|tsx|mjs)$/.test(f))
      .flatMap((f) => {
        const p = parseLessonSource(readFileSync(join(root, dir, f), "utf8"));
        return [...p.theory, ...p.conclusion].flatMap((b) => b.chunks.map((c) => ({ file: `${dir}/${f}`, ...c })));
      }),
  );

describe("box tables", () => {
  it("reads headers, wrapped cells and trailing text", () => {
    const out = parseBoxTables(
      [
        "┌─────┬──────┐",
        "│ A   │ B    │",
        "├─────┼──────┤",
        "│ one │ two  │",
        "│     │ more │",
        "└─────┴──────┘",
        "after",
      ].join("\n"),
    );
    expect(out).toEqual([
      { type: "table", header: ["A", "B"], rows: [["one", "two more"]] },
      { type: "text", text: "after" },
    ]);
  });

  it("turns every boxed block in the lessons into a table", () => {
    const boxed = chunks.filter((c) => (c.type === "table" || c.type === "pre") && c.text.includes("┌"));
    expect(boxed.length).toBeGreaterThan(80);
    const left = boxed.filter((c) => "text" in c && !parseBoxTables(c.text)).map((c) => c.file);
    expect(left).toEqual([]);
  });

  it("only shows diagrams that exist", () => {
    const names = chunks.flatMap((c) => (c.type === "diagram" ? [c.name] : []));
    expect(names.length).toBeGreaterThanOrEqual(17);
    const drawn = readdirSync(join(root, "web/public/diagrams")).map((f) => f.replace(".svg", ""));
    expect(names.filter((n) => !drawn.includes(n))).toEqual([]);
  });
});
