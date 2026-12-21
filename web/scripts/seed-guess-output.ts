/**
 * Drafts Guess the Output questions from the lessons' `// Output:` comments (PLATFORM_PLAN.md §7.1, §13.3).
 * A section becomes a candidate when it runs on its own, finishes cleanly, and prints exactly
 * the lines its comments promise — so the answer is already proven. Distractors come from a
 * small table of common misconceptions; a human still writes the explanation and picks the topic.
 *
 *   node scripts/seed-guess-output.ts                # print a summary
 *   node scripts/seed-guess-output.ts --write        # also write content/generated/question-drafts.json
 *   node scripts/seed-guess-output.ts closures       # only lesson keys containing "closures"
 *
 * Needs `npm run extract` first. Finished questions go in content/questions/guess-output/<topic>.ts.
 */
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { availableParallelism } from "node:os";
import { fileURLToPath } from "node:url";
import type { LessonDoc } from "../src/lib/content/types.ts";
import { runInNode } from "./sandbox/node-runner.ts";

const WEB = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const GEN = join(WEB, "content", "generated");

const args = process.argv.slice(2);
const write = args.includes("--write");
const filter = args.find((a) => !a.startsWith("--"));

const MAX_CODE_LINES = 12;
const MAX_OUTPUT_LINES = 4;

/** Plausible wrong answers for an output, by its shape. */
export function distractors(answer: string): string[] {
  const out = new Set<string>();
  const num = Number(answer);
  if (answer !== "" && Number.isFinite(num) && !answer.includes("\n")) {
    out
      .add(String(num + 1))
      .add(String(num - 1))
      .add("NaN")
      .add("undefined");
  } else if (answer === "true" || answer === "false") {
    out
      .add(answer === "true" ? "false" : "true")
      .add("undefined")
      .add("TypeError");
  } else if (answer === "undefined") {
    out.add("null").add("0").add("ReferenceError");
  } else if (!answer.includes("\n")) {
    out.add("undefined").add("[object Object]").add("TypeError").add(`"${answer}"`);
  } else {
    const lines = answer.split("\n");
    out.add([...lines].reverse().join("\n")); // the order flipped
    out.add([...lines.slice(1), lines[0]].join("\n")); // the first moved last
    out.add(lines.slice(0, -1).join("\n")); // one line short
  }
  out.delete(answer);
  return [...out].slice(0, 3);
}

interface Draft {
  id: string;
  sourceRef: string;
  title: string;
  code: string;
  answer: string;
  options: string[];
}

const jobs: { doc: LessonDoc; n: number; title: string; code: string; expected: string[] }[] = [];
for (const mod of readdirSync(join(GEN, "lessons"))) {
  for (const file of readdirSync(join(GEN, "lessons", mod))) {
    const doc = JSON.parse(readFileSync(join(GEN, "lessons", mod, file), "utf8")) as LessonDoc;
    if (filter && !doc.key.includes(filter)) continue;
    if (doc.language !== "js") continue;
    for (const s of doc.sections) {
      const lines = s.code.trim().split("\n").length;
      if (!s.run || !s.expected.length || lines > MAX_CODE_LINES || s.expected.length > MAX_OUTPUT_LINES) continue;
      jobs.push({ doc, n: s.n, title: s.title, code: s.code.trim(), expected: s.expected });
    }
  }
}

const drafts: Draft[] = [];
const queue = [...jobs];
async function worker() {
  for (let job = queue.shift(); job; job = queue.shift()) {
    const { status, events } = await runInNode({ code: job.code, language: "js" }, { wallMs: 5_000 });
    if (status !== "ok") continue;
    const printed = events.flatMap((e) => (e.type === "console" && e.level === "log" ? [e.text] : []));
    // keep only sections whose comments match the real output line for line
    if (printed.length !== job.expected.length || printed.some((p, i) => p !== job.expected[i].trim())) continue;
    const answer = printed.join("\n");
    drafts.push({
      id: `${job.doc.key}#${job.n}`,
      sourceRef: `${job.doc.key} §${job.n}`,
      title: job.title,
      code: job.code.replace(/[ \t]*\/\/ ?Output:.*$/gm, ""), // the comments would give the answer away
      answer,
      options: [answer, ...distractors(answer)],
    });
  }
}
await Promise.all(Array.from({ length: Math.max(2, availableParallelism() - 1) }, worker));
drafts.sort((a, b) => a.id.localeCompare(b.id, undefined, { numeric: true }));

console.log(`${jobs.length} short sections with // Output comments → ${drafts.length} drafts whose comments match a real run`); // prettier-ignore
if (write) {
  mkdirSync(GEN, { recursive: true });
  const path = join(GEN, "question-drafts.json");
  writeFileSync(path, JSON.stringify(drafts, null, 2));
  console.log(`wrote ${path}`);
}
