/**
 * Runs every Guess the Output question through the real sandbox harness (the same console
 * formatter the browser uses, in Node worker_threads) and fails unless:
 *   - the program finishes without an error,
 *   - its console output equals the question's `answer` exactly,
 *   - the structure is valid (4 distinct options, the answer among them, an explanation …).
 * Because every option is the exact output, a wrong option can never equal the real output.
 *
 *   node scripts/verify-questions.ts            # all topics
 *   node scripts/verify-questions.ts closures   # only ids / topics containing "closures"
 *   node scripts/verify-questions.ts --report   # also print the coverage table
 */
import { availableParallelism } from "node:os";
import { TOPICS } from "../content/questions/guess-output/topics.ts";
import { validateQuestions } from "../src/lib/guess/validate.ts";
import type { GuessQuestion } from "../src/lib/guess/types.ts";
import { runInNode } from "./sandbox/node-runner.ts";

const args = process.argv.slice(2);
const filter = args.find((a) => !a.startsWith("--"));

const all: GuessQuestion[] = [];
for (const t of TOPICS) all.push(...((await import(`../content/questions/guess-output/${t.id}.ts`)) as { default: GuessQuestion[] }).default); // prettier-ignore

const failures: string[] = [];
for (const e of validateQuestions(all)) failures.push(e);

const todo = all.filter((x) => !filter || x.id.includes(filter) || x.topic.includes(filter));
const queue = [...todo];
const started = Date.now();

async function worker() {
  for (let item = queue.shift(); item; item = queue.shift()) {
    const { status, events } = await runInNode({ code: item.code, language: item.language }, { wallMs: 10_000 });
    const error = events.find((e) => e.type === "error");
    if (status !== "ok" || error) {
      const why = error?.type === "error" ? `${error.name}: ${error.message}` : status;
      failures.push(`${item.id}: the code does not finish cleanly (${why}) — catch errors and log e.name instead`);
      continue;
    }
    const logs = events.flatMap((e) => (e.type === "console" ? [e] : []));
    if (logs.some((l) => l.level !== "log")) failures.push(`${item.id}: only console.log is allowed in questions`);
    const actual = logs.map((l) => l.text).join("\n");
    if (actual !== item.answer)
      failures.push(
        `${item.id}: answer is ${JSON.stringify(item.answer)} but the code prints ${JSON.stringify(actual)}`,
      );
  }
}
await Promise.all(Array.from({ length: Math.max(2, availableParallelism() - 1) }, worker));

if (args.includes("--report")) {
  console.log("topic".padEnd(14), "easy  med  hard  total");
  for (const t of TOPICS) {
    const qs = all.filter((x) => x.topic === t.id);
    const n = (d: number) => String(qs.filter((x) => x.difficulty === d).length).padStart(4);
    console.log(t.id.padEnd(14), n(1), " ", n(2), n(3), String(qs.length).padStart(6));
  }
  const n = (d: number) => String(all.filter((x) => x.difficulty === d).length).padStart(4);
  console.log("total".padEnd(14), n(1), " ", n(2), n(3), String(all.length).padStart(6));
}

const secs = ((Date.now() - started) / 1000).toFixed(1);
console.log(`ran ${todo.length}/${all.length} questions in ${secs}s`);
if (failures.length) {
  console.error(`\n✗ ${failures.length} problem(s):\n  ${failures.join("\n  ")}`);
  process.exit(1);
}
console.log("✓ every question's answer matches a real run");
