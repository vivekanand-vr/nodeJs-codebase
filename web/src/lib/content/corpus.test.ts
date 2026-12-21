/**
 * Runs the real parser over every lesson referenced by the curriculum — guards against
 * content edits that break extraction (missing files, skipped section numbers, leaked headings).
 */
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { curriculum } from "../../../content/curriculum";
import { slugFromFile } from "../../../scripts/extract-lessons";
import { parseLessonSource } from "./parse-lesson";

const REPO = resolve(__dirname, "../../../..");
const lessons = curriculum.flatMap((t) => t.modules.flatMap((m) => m.lessons.map((l) => ({ ...l, moduleId: m.id }))));

describe("curriculum", () => {
  it("has unique module ids and unique lesson slugs per module", () => {
    const modules = curriculum.flatMap((t) => t.modules.map((m) => m.id));
    expect(new Set(modules).size).toBe(modules.length);
    for (const t of curriculum)
      for (const m of t.modules) {
        const slugs = m.lessons.map((l) => l.slug ?? slugFromFile(l.source ?? l.project!.root));
        expect(new Set(slugs).size, m.id).toBe(slugs.length);
      }
  });

  it("references files that exist", () => {
    for (const l of lessons) {
      const paths = l.project ? l.project.files.map((f) => `${l.project!.root}/${f}`) : [l.source!];
      for (const p of [...paths, ...(l.extras ?? []).map((e) => e.file)])
        expect(existsSync(resolve(REPO, p)), p).toBe(true);
    }
  });
});

describe.each(lessons.filter((l) => l.source).map((l) => [l.source!, l] as const))("%s", (source) => {
  const parsed = parseLessonSource(readFileSync(resolve(REPO, source), "utf8"));

  it("parses into sequential sections with no leaked headings", () => {
    const isServerFile = source.startsWith("Module_04");
    if (isServerFile) return expect(parsed.preamble.length).toBeGreaterThan(0);
    expect(parsed.sections.length).toBeGreaterThan(0);
    expect(parsed.sections.map((s) => s.n)).toEqual(parsed.sections.map((_, i) => i + 1));
    for (const s of parsed.sections) {
      expect(s.title.length).toBeGreaterThan(0);
      expect(s.code).not.toMatch(/\/\/ ─── \d+\./);
    }
  });

  it("has a title (from the header or the curriculum)", () => {
    expect(parsed.title ?? source.startsWith("Module_04")).toBeTruthy();
  });
});
