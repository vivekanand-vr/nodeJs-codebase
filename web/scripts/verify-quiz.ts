/**
 * Checks the quiz banks beyond their structure:
 *   - `prints`: the code really prints that (fill: with the right option in the blank, and no
 *     wrong option gives the same output),
 *   - JS "which line throws": the program fails exactly when that line is added,
 *   - TS "which line": the type checker reports errors on that line only,
 *   - TS "fill": the right option type-checks.
 *
 *   node scripts/verify-quiz.ts             # everything
 *   node scripts/verify-quiz.ts promises    # only ids / lessons containing "promises"
 *   node scripts/verify-quiz.ts --report    # also print the coverage table
 */
import { availableParallelism } from "node:os";
import { readFileSync } from "node:fs";
import ts from "typescript";
import { quizLoaders } from "../content/questions/quiz/index.ts";
import { validateQuiz } from "../src/lib/quiz/validate.ts";
import { BLANK, moduleOf, type QuizQuestion } from "../src/lib/quiz/types.ts";
import { runInNode } from "./sandbox/node-runner.ts";

const args = process.argv.slice(2);
const filter = args.find((a) => !a.startsWith("--"));

const course = JSON.parse(readFileSync(new URL("../content/generated/course.json", import.meta.url), "utf8")) as {
  tracks: { modules: { lessons: { key: string }[] }[] }[];
};
const lessonKeys = course.tracks.flatMap((t) => t.modules.flatMap((m) => m.lessons.map((l) => l.key)));
const all = (await Promise.all(quizLoaders.map((load) => load()))).flat();
const failures: string[] = validateQuiz(all, lessonKeys);

async function output(code: string, language: "js" | "ts") {
  const { status, events } = await runInNode({ code, language }, { wallMs: 10_000 });
  const ok = status === "ok" && !events.some((e) => e.type === "error");
  return { ok, text: events.flatMap((e) => (e.type === "console" ? [e.text] : [])).join("\n") };
}

const OPTIONS: ts.CompilerOptions = {
  strict: true,
  noEmit: true,
  target: ts.ScriptTarget.ES2022,
  lib: ["lib.es2022.d.ts", "lib.dom.d.ts"],
  experimentalDecorators: false,
  types: [],
};
const host = ts.createCompilerHost(OPTIONS);
const libCache = new Map<string, ts.SourceFile | undefined>();

/** 1-based lines with a type or syntax error. */
function typeErrorLines(code: string): number[] {
  const file = "question.ts";
  // `export {}` makes it a module, so names like `name` do not clash with globals
  const source = ts.createSourceFile(file, `${code}\nexport {};`, ts.ScriptTarget.ES2022, true);
  const program = ts.createProgram([file], OPTIONS, {
    ...host,
    fileExists: (f) => f === file || host.fileExists(f),
    getSourceFile: (f, v) => {
      if (f === file) return source;
      if (!libCache.has(f)) libCache.set(f, host.getSourceFile(f, v));
      return libCache.get(f);
    },
  });
  const found = [...program.getSyntacticDiagnostics(source), ...program.getSemanticDiagnostics(source)];
  return [...new Set(found.map((d) => source.getLineAndCharacterOfPosition(d.start ?? 0).line + 1))];
}

async function check(q: QuizQuestion) {
  const fail = (m: string) => failures.push(`${q.id} (${q.lesson}): ${m}`);
  if (!q.code) return;
  const filled = (option: string) => q.code!.replace(BLANK, () => option);
  const code = q.kind === "fill" ? filled(q.options[q.answer[0]]) : q.code;

  if (q.kind === "line") {
    if (q.language === "ts") {
      const lines = typeErrorLines(code);
      if (lines.join() !== String(q.answer[0])) fail(`type errors on lines [${lines}], answer says ${q.answer[0]}`);
    } else {
      const lines = code.split("\n");
      const before = await output(lines.slice(0, q.answer[0] - 1).join("\n"), "js");
      const upTo = await output(lines.slice(0, q.answer[0]).join("\n"), "js");
      if (!before.ok) fail("the program already fails before the answer line");
      if (upTo.ok) fail("the answer line does not throw");
    }
  }
  if (q.kind === "fill" && q.language === "ts") {
    const lines = typeErrorLines(code);
    if (lines.length) fail(`the right option does not type-check (lines ${lines})`);
  }
  if (q.prints !== undefined) {
    const real = await output(code, q.language);
    if (!real.ok || real.text !== q.prints)
      fail(`should print ${JSON.stringify(q.prints)}, ${real.ok ? "prints" : "fails after"} ${JSON.stringify(real.text)}`); // prettier-ignore
    if (q.kind === "fill")
      for (const [i, option] of q.options.entries()) {
        if (i === q.answer[0]) continue;
        const other = await output(filled(option), q.language);
        if (other.ok && other.text === q.prints) fail(`wrong option ${JSON.stringify(option)} also works`);
      }
  }
}

const todo = all.filter((q) => !filter || q.id.includes(filter) || q.lesson.includes(filter));
const queue = [...todo];
async function worker() {
  for (let q = queue.shift(); q; q = queue.shift()) await check(q);
}
await Promise.all(Array.from({ length: Math.max(2, availableParallelism() - 1) }, worker));

if (args.includes("--report")) {
  const row = (name: string, qs: QuizQuestion[]) =>
    console.log(name.padEnd(26), [1, 2, 3].map((d) => String(qs.filter((q) => q.difficulty === d).length).padStart(4)).join(" "), String(qs.length).padStart(6)); // prettier-ignore
  console.log("module".padEnd(26), "easy  med hard  total");
  for (const m of new Set(all.map(moduleOf)))
    row(
      m,
      all.filter((q) => moduleOf(q) === m),
    );
  row("total", all);
  for (const kind of new Set(all.map((q) => q.kind))) console.log(kind.padEnd(8), all.filter((q) => q.kind === kind).length); // prettier-ignore
}

console.log(`checked ${todo.length}/${all.length} questions`);
if (failures.length) {
  console.error(`\n✗ ${failures.length} problem(s):\n  ${failures.join("\n  ")}`);
  process.exit(1);
}
console.log("✓ quiz banks are valid");
