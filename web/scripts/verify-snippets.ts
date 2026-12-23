/**
 * Runs every runnable lesson section through the real sandbox harness (in Node worker_threads)
 * and fails if one errors unexpectedly — so the ▶ Run buttons on the site work.
 *
 *   node scripts/verify-snippets.ts            # all lessons
 *   node scripts/verify-snippets.ts promises   # only lesson keys containing "promises"
 *   node scripts/verify-snippets.ts --report   # also list sections whose output differs from `// Output:`
 *
 * Sections that need a page run in the browser instead: e2e/dom-snippets.spec.ts.
 * Needs `npm run extract` first.
 */
import { readdirSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { availableParallelism } from "node:os";
import type { LessonDoc, LessonSection } from "../src/lib/content/types.ts";
import { compareOutput } from "../src/lib/sandbox/expected.ts";
import { runInNode } from "./sandbox/node-runner.ts";

const WEB = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const GEN = join(WEB, "content", "generated", "lessons");

/**
 * Sections that are *meant* to end in an error (the lesson demonstrates it), keyed
 * `<moduleId>/<slug>#<section>` or `<extra file>#<section>` → the outcomes allowed
 * (an error name, or "ok" for sections that only fail sometimes).
 */
export const EXPECTED_ERRORS: Record<string, string[]> = {
  // TDZ demo: reading `x` before its `let` throws on purpose
  "interview-gotchas/closures-and-scope#4": ["ReferenceError"],
  "JavaScript Code Snippets/01-closures_and_scopes.js#4": ["ReferenceError"],
  // retry demo with Math.random() — fails some of the time by design
  "interview-gotchas/async-and-promises#7": ["Error", "ok"],
  "JavaScript Code Snippets/03-async_programming_and_promises.js#7": ["Error", "ok"],
  // fetch("/api/data") — a relative URL has no server in Node; in the browser it 404s
  "interview-gotchas/async-and-promises#10": ["TypeError", "ok"],
  "JavaScript Code Snippets/03-async_programming_and_promises.js#10": ["TypeError", "ok"],
};

interface Job {
  key: string;
  section: LessonSection;
  language: "js" | "ts";
}

const args = process.argv.slice(2);
const report = args.includes("--report");
const filter = args.find((a) => !a.startsWith("--"));

const jobs: Job[] = [];
for (const mod of readdirSync(GEN)) {
  for (const file of readdirSync(join(GEN, mod))) {
    const doc = JSON.parse(readFileSync(join(GEN, mod, file), "utf8")) as LessonDoc;
    const lang = doc.language === "js" ? "js" : "ts";
    for (const s of doc.sections)
      if (s.run && !s.run.dom) jobs.push({ key: `${doc.key}#${s.n}`, section: s, language: lang });
    for (const extra of doc.extras)
      for (const s of extra.sections)
        if (s.run && !s.run.dom)
          jobs.push({ key: `${extra.sourcePath}#${s.n}`, section: s, language: extra.language === "js" ? "js" : "ts" });
  }
}
const unique = [...new Map(jobs.map((j) => [j.key, j])).values()].filter((j) => !filter || j.key.includes(filter));

const failures: string[] = [];
const mismatches: string[] = [];
let matched = 0;
let compared = 0;
const queue = [...unique];
const started = Date.now();

async function worker() {
  for (let job = queue.shift(); job; job = queue.shift()) {
    const run = job.section.run!;
    const { status, events } = await runInNode(
      { code: run.program, language: job.language, mutedLines: run.muted, node: run.node },
      { wallMs: 20_000 },
    );
    const error = events.find((e) => e.type === "error");
    const allowed = EXPECTED_ERRORS[job.key];
    const outcome = status === "ok" ? "ok" : error?.type === "error" ? error.name : status;
    if (allowed ? !allowed.includes(outcome) : outcome !== "ok") {
      const desc = error?.type === "error" ? `${error.name}: ${error.message}${error.line ? ` (line ${error.line})` : ""}` : outcome; // prettier-ignore
      failures.push(`${job.key}  →  ${allowed ? `expected ${allowed.join(" or ")}, got ` : ""}${desc}`);
    }
    if (job.section.expected.length) {
      const lines = events.flatMap((e) => (e.type === "console" ? [e.text] : []));
      const cmp = compareOutput(job.section.expected, lines);
      compared += cmp.total;
      matched += cmp.matched;
      if (cmp.matched < cmp.total) mismatches.push(`${job.key}  ${cmp.matched}/${cmp.total}`);
    }
  }
}

await Promise.all(Array.from({ length: Math.max(2, availableParallelism() - 1) }, worker));

const secs = ((Date.now() - started) / 1000).toFixed(1);
console.log(`ran ${unique.length} sections in ${secs}s · // Output lines matched: ${matched}/${compared}`);
if (report && mismatches.length)
  console.log(`\nsections with unmatched // Output lines:\n  ${mismatches.sort().join("\n  ")}`);
if (failures.length) {
  console.error(`\n✗ ${failures.length} section(s) failed:\n  ${failures.sort().join("\n  ")}`);
  process.exit(1);
}
console.log("✓ every runnable section ran without unexpected errors");
