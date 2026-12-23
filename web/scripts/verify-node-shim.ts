/**
 * Differential check for the simulated Node runtime: runs every `node` section both through
 * the sandbox shim and through the real `node` binary, and lists sections whose output differs.
 *
 *   node scripts/verify-node-shim.ts [lesson key filter]
 *
 * Needs `npm run extract` first. Numbers, ids and paths are ignored when comparing, because
 * timings, ports and temp directories differ from run to run. Differences are a report to read,
 * not a failure.
 */
import { execFile } from "node:child_process";
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { availableParallelism, tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { stripVTControlCharacters } from "node:util";
import type { LessonDoc, SectionRun } from "../src/lib/content/types.ts";
import { runInNode } from "./sandbox/node-runner.ts";

const GEN = join(resolve(dirname(fileURLToPath(import.meta.url)), ".."), "content", "generated", "lessons");
const filter = process.argv[2];

const jobs: { key: string; run: SectionRun; language: "js" | "ts" }[] = [];
for (const mod of readdirSync(GEN))
  for (const file of readdirSync(join(GEN, mod))) {
    const doc = JSON.parse(readFileSync(join(GEN, mod, file), "utf8")) as LessonDoc;
    for (const s of doc.sections) {
      const key = `${doc.key}#${s.n}`;
      if (s.run?.node && (!filter || key.includes(filter)))
        jobs.push({ key, run: s.run, language: doc.language === "js" ? "js" : "ts" });
    }
  }

const normalize = (text: string) =>
  stripVTControlCharacters(text)
    .split("\n")
    .map((l) =>
      l
        .trim()
        .replace(/['"]?(?:[A-Za-z]:\\|\/)[^\s'",]+/g, "<path>")
        .replace(/[0-9a-f]{8,}(-[0-9a-f]{4,})*/gi, "<id>")
        .replace(/\d+(\.\d+)?/g, "#"),
    )
    .filter(Boolean);

function runReal(program: string, language: "js" | "ts"): Promise<string> {
  const dir = mkdtempSync(join(tmpdir(), "shim-diff-"));
  const file = join(dir, `section.${language}`);
  writeFileSync(file, program);
  return new Promise((done) => {
    execFile(process.execPath, ["--no-warnings", file], { cwd: dir, timeout: 15_000 }, (error, stdout, stderr) => {
      rmSync(dir, { recursive: true, force: true });
      done(`${stdout}${stderr}${error?.killed ? "\n<timed out>" : ""}`);
    });
  });
}

const reports: string[] = [];
let skipped = 0;
const queue = [...jobs];

async function worker() {
  for (let job = queue.shift(); job; job = queue.shift()) {
    // express isn't a dependency of the site, so real Node has nothing to compare with
    if (/require\(\s*["']express["']\s*\)|from\s+["']express["']/.test(job.run.program)) {
      skipped++;
      continue;
    }
    const { events } = await runInNode(
      { code: job.run.program, language: job.language, mutedLines: job.run.muted, node: true },
      { wallMs: 20_000 },
    );
    const shim = normalize(events.flatMap((e) => (e.type === "console" ? [e.text] : [])).join("\n"));
    const real = normalize(await runReal(job.run.program, job.language));
    // real Node also prints what the sandbox mutes, so every shim line must appear in its output
    const pool = [...real];
    const missing = shim.filter((line) => {
      const at = pool.indexOf(line);
      if (at >= 0) pool.splice(at, 1);
      return at < 0;
    });
    const extra = job.run.muted.length ? [] : pool;
    if (missing.length || extra.length)
      reports.push(
        [job.key, ...missing.slice(0, 4).map((l) => `  shim: ${l}`), ...extra.slice(0, 4).map((l) => `  real: ${l}`)].join("\n"), // prettier-ignore
      );
  }
}

await Promise.all(Array.from({ length: Math.max(2, availableParallelism() - 1) }, worker));
console.log(`compared ${jobs.length - skipped} node sections with real Node (${skipped} express sections skipped)`);
console.log(reports.length ? `\n${reports.length} differ:\n${reports.sort().join("\n")}` : "✓ same output");
