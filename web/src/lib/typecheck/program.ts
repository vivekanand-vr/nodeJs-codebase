/**
 * Type-checker grading, shared by the editor (Monaco's TS worker) and the tests (`typescript`).
 * A challenge's type tests are appended to the learner's code, each in its own block, and a
 * compiler error inside a block fails that test.
 */
import type { Challenge } from "../content/challenge-types.ts";
import type { TestEvent } from "../sandbox/protocol.ts";

export interface TypeDiagnostic {
  code: number;
  message: string;
  /** 1-based line of the checked source; 0 when the error has no position */
  line: number;
  syntax: boolean;
}

/** Available to every type test. */
const PRELUDE = [
  "type Expect<T extends true> = T;",
  "type Equal<X, Y> = (<T>() => T extends X ? 1 : 2) extends <T>() => T extends Y ? 1 : 2 ? true : false;",
];

const SUPPRESSION = /@ts-(nocheck|ignore|expect-error)/;

export const needsTypeCheck = (c: Challenge) => !!(c.mustCompile || c.mustNotCompile || c.typeTests?.length);

export function buildTypeProgram(c: Challenge, code: string) {
  const userLines = code.split("\n").length;
  const lines = code.split("\n");
  const ranges: [start: number, end: number][] = [];
  if (c.typeTests?.length) {
    lines.push(...PRELUDE);
    for (const t of c.typeTests) {
      const start = lines.length + 1;
      lines.push("{", ...t.code.split("\n"), "}");
      ranges.push([start, lines.length]);
    }
  }
  return { source: lines.join("\n"), userLines, ranges };
}

const result = (name: string, message?: string): TestEvent => ({
  type: "test",
  name,
  pass: message === undefined,
  hidden: false,
  ...(message === undefined ? {} : { message }),
});

const describe = (d: TypeDiagnostic, withLine: boolean) =>
  `${withLine && d.line ? `line ${d.line}: ` : ""}TS${d.code} ${d.message}`;

/** Turns the diagnostics of `buildTypeProgram(c, code).source` into test results. */
export function gradeTypes(c: Challenge, code: string, diagnostics: TypeDiagnostic[]): TestEvent[] {
  const { userLines, ranges } = buildTypeProgram(c, code);
  const out: TestEvent[] = [];

  // Suppression comments would switch the grading off.
  const suppressed = SUPPRESSION.exec(code);
  if (suppressed) out.push(result("No suppressed type errors", `Remove the ${suppressed[0]} comment.`));

  // After a syntax error the appended tests may not have been parsed at all.
  const syntax = diagnostics.find((d) => d.syntax);
  if (syntax) return [...out, result("Parses without syntax errors", describe(syntax, syntax.line <= userLines))];

  const own = diagnostics.filter((d) => d.line <= userLines);
  if (c.mustCompile) out.push(result("Type-checks with no errors", own[0] && describe(own[0], true)));
  if (c.mustNotCompile) {
    const hit = own.some((d) => d.code === c.mustNotCompile);
    const got = own.map((d) => `TS${d.code}`).join(", ") || "no errors";
    out.push(
      result(
        `Is rejected by the compiler (TS${c.mustNotCompile})`,
        hit ? undefined : `Expected error TS${c.mustNotCompile}, got ${got}`,
      ),
    );
  }
  c.typeTests?.forEach((t, i) => {
    const [start, end] = ranges[i];
    const failed = diagnostics.find((d) => d.line >= start && d.line <= end);
    out.push(result(t.name, failed && `${t.code}\n${describe(failed, false)}`));
  });
  return out;
}
