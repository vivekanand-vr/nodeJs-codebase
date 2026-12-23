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
import type { TestEvent } from "../sandbox/protocol";
import { buildTypeProgram, gradeTypes, needsTypeCheck, type TypeDiagnostic } from "../typecheck/program";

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

/** Parsed lib files are reused: parsing them again for every challenge is slow. */
const libs = new Map<string, ts.SourceFile | undefined>();

function diagnostics(code: string): TypeDiagnostic[] {
  const files: Record<string, string> = { "/challenge.ts": code, "/globals.d.ts": GLOBALS };
  const host = ts.createCompilerHost(OPTIONS);
  const original = { getSourceFile: host.getSourceFile, fileExists: host.fileExists, readFile: host.readFile };
  host.getSourceFile = (name, lang, ...rest) => {
    if (name in files) return ts.createSourceFile(name, files[name], lang);
    if (!libs.has(name)) libs.set(name, original.getSourceFile(name, lang, ...rest));
    return libs.get(name);
  };
  host.fileExists = (name) => name in files || original.fileExists(name);
  host.readFile = (name) => files[name] ?? original.readFile(name);
  const program = ts.createProgram(["/challenge.ts", "/globals.d.ts"], OPTIONS, host);
  const sf = program.getSourceFile("/challenge.ts")!;
  const map = (list: readonly ts.Diagnostic[], syntax: boolean) =>
    list.map((d) => ({
      code: d.code,
      message: ts.flattenDiagnosticMessageText(d.messageText, " "),
      line: d.start === undefined ? 0 : sf.getLineAndCharacterOfPosition(d.start).line + 1,
      syntax,
    }));
  return [...map(program.getSyntacticDiagnostics(sf), true), ...map(program.getSemanticDiagnostics(sf), false)];
}

async function grade(c: Challenge, code: string) {
  const results: TestEvent[] = [];
  if (needsTypeCheck(c)) results.push(...gradeTypes(c, code, diagnostics(buildTypeProgram(c, code).source)));
  const { events } = await runInNode({ code, language: c.language, tests: c.tests, expectConsole: c.expectedConsole });
  results.push(...events.filter((e) => e.type === "test"));
  const failures = results.filter((e) => !e.pass).map((e) => `${e.name}: ${e.message ?? ""}`);
  for (const e of events) if (e.type === "error") failures.push(`${e.name}: ${e.message}`);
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
        expect(c.tests?.length || c.expectedConsole?.length || needsTypeCheck(c), c.id).toBeTruthy();
      }
    }
  });
});

describe("Tracks 1–4", () => {
  // lessons written for the platform live in Module_07 onwards
  const modules = curriculum.slice(0, 4).flatMap((t) => t.modules);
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

// each run mostly waits on its own worker, so several go at once
describe.concurrent.each(entries.map(([lesson, c]) => [`${lesson} › ${c.id}`, c] as const))(
  "%s",
  { timeout: 20_000 },
  (_name, c) => {
    it("solution passes", async () => {
      expect(await grade(c, c.solution)).toEqual([]);
    });
    it("starter code fails", async () => {
      expect((await grade(c, c.starterCode)).length).toBeGreaterThan(0);
    });
  },
);

describe("type grading", () => {
  const puzzle = challengesByLesson["type-challenges/type-challenges"].find((c) => c.id === "my-pick")!;
  const failed = async (code: string) => (await grade(puzzle, code)).length > 0;

  it("cannot be switched off from the learner's code", async () => {
    expect(await failed(`// @ts-nocheck\n${puzzle.starterCode}`)).toBe(true);
    expect(await failed(`${puzzle.solution}/* unterminated`)).toBe(true);
    expect(await failed("type MyPick<T, K extends keyof T> = any;")).toBe(true);
  });
});
