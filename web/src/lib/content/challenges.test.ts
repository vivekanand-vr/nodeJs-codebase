// @vitest-environment node
/**
 * Every challenge must be solvable and not pre-solved: its solution passes every check (tests,
 * expected output, type-checking) and its starter code fails at least one. Runs in the real
 * sandbox harness; TypeScript checks use the same compiler options as the editor.
 */
import ts from "typescript";
import { describe, expect, it } from "vitest";
import { bossByModule, bossKey, challengesByLesson } from "../../../content/challenges";
import { BOSS_COUNT } from "../progress/achievements";
import { curriculum } from "../../../content/curriculum";
import { runInNode } from "../../../scripts/sandbox/node-runner";
import { slugFromFile } from "../../../scripts/extract-lessons";
import type { Challenge } from "./challenge-types";

const OPTIONS: ts.CompilerOptions = {
  target: ts.ScriptTarget.ES2020,
  module: ts.ModuleKind.ESNext,
  moduleResolution: ts.ModuleResolutionKind.Node10,
  strict: true,
  noEmit: true,
  moduleDetection: ts.ModuleDetectionKind.Force,
  lib: ["lib.es2023.d.ts", "lib.dom.d.ts"],
  types: [],
};
const GLOBALS =
  "declare function require(id: string): any;\ndeclare var module: { exports: any };\ndeclare var exports: any;\n";

function diagnostics(code: string): number[] {
  const files: Record<string, string> = { "/challenge.ts": code, "/globals.d.ts": GLOBALS };
  const host = ts.createCompilerHost(OPTIONS);
  const original = { getSourceFile: host.getSourceFile, fileExists: host.fileExists, readFile: host.readFile };
  host.getSourceFile = (name, lang, ...rest) =>
    name in files ? ts.createSourceFile(name, files[name], lang) : original.getSourceFile(name, lang, ...rest);
  host.fileExists = (name) => name in files || original.fileExists(name);
  host.readFile = (name) => files[name] ?? original.readFile(name);
  const program = ts.createProgram(["/challenge.ts", "/globals.d.ts"], OPTIONS, host);
  const sf = program.getSourceFile("/challenge.ts")!;
  return [...program.getSyntacticDiagnostics(sf), ...program.getSemanticDiagnostics(sf)].map((d) => d.code);
}

async function grade(c: Challenge, code: string) {
  const failures: string[] = [];
  if (c.language === "ts" && c.mustCompile) {
    const codes = diagnostics(code);
    if (codes.length) failures.push(`type errors: ${codes.map((x) => `TS${x}`).join(", ")}`);
  }
  if (c.language === "ts" && c.mustNotCompile) {
    const codes = diagnostics(code);
    if (!codes.includes(c.mustNotCompile))
      failures.push(`expected TS${c.mustNotCompile}, got ${codes.join(", ") || "none"}`);
  }
  const { events } = await runInNode({ code, language: c.language, tests: c.tests, expectConsole: c.expectedConsole });
  for (const e of events) if (e.type === "test" && !e.pass) failures.push(`${e.name}: ${e.message ?? ""}`);
  return failures;
}

const entries = [
  ...Object.entries(challengesByLesson).flatMap(([lesson, list]) => list.map((c) => [lesson, c] as const)),
  ...Object.entries(bossByModule).map(([moduleId, c]) => [bossKey(moduleId), c] as const),
];

describe("challenge registry", () => {
  it("only references real lessons, with unique ids and 3+ challenges each", () => {
    const keys = new Set(
      curriculum.flatMap((t) =>
        t.modules.flatMap((m) =>
          m.lessons.map((l) => `${m.id}/${l.slug ?? slugFromFile(l.source ?? l.project!.root)}`),
        ),
      ),
    );
    for (const [lesson, list] of Object.entries(challengesByLesson)) {
      expect(keys.has(lesson), lesson).toBe(true);
      expect(list.length, lesson).toBeGreaterThanOrEqual(3);
      expect(new Set(list.map((c) => c.id)).size, lesson).toBe(list.length);
      for (const c of list) {
        expect(c.hints.length, c.id).toBeGreaterThan(0);
        expect(c.tests?.length || c.expectedConsole?.length || c.mustCompile || c.mustNotCompile, c.id).toBeTruthy();
      }
    }
  });
});

describe("Tracks 1–3", () => {
  // lessons written for the platform live in Module_07 onwards
  const modules = curriculum.slice(0, 3).flatMap((t) => t.modules);
  const isNew = (source = "") => /^Module_(0[7-9]|1[0-2])/.test(source);
  const added = modules.flatMap((m) =>
    m.lessons.filter((l) => isNew(l.source)).map((l) => `${m.id}/${l.slug ?? slugFromFile(l.source!)}`),
  );

  it("has challenges for every new lesson and a boss for every module that has one", () => {
    expect(added.filter((k) => !challengesByLesson[k])).toEqual([]);
    const withNew = [...new Set(added.map((k) => k.split("/")[0]))].sort();
    expect(Object.keys(bossByModule).sort()).toEqual(withNew);
    expect(BOSS_COUNT).toBe(withNew.length);
    for (const c of Object.values(bossByModule)) expect(c.difficulty).toBe("boss");
  });
});

describe.each(entries.map(([lesson, c]) => [`${lesson} › ${c.id}`, c] as const))("%s", (_name, c) => {
  it("solution passes", async () => {
    expect(await grade(c, c.solution)).toEqual([]);
  });
  it("starter code fails", async () => {
    expect((await grade(c, c.starterCode)).length).toBeGreaterThan(0);
  });
});
