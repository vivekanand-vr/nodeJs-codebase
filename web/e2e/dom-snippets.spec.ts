/** Runs every lesson section that needs a page, as a learner would, and checks its output. */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "@playwright/test";
import type { LessonDoc } from "../src/lib/content/types";

const GEN = join(process.cwd(), "content", "generated", "lessons");
const lessons = readdirSync(GEN)
  .flatMap((m) => readdirSync(join(GEN, m)).map((f) => JSON.parse(readFileSync(join(GEN, m, f), "utf8")) as LessonDoc))
  .map((doc) => ({
    key: doc.key,
    sections: [...doc.sections, ...doc.extras.flatMap((e) => e.sections)].filter((s) => s.run?.dom),
  })) // prettier-ignore
  .filter((l) => l.sections.length);

/** `<lesson>#<section>` → `// Output:` lines that can't match, because they describe rather than quote the output. */
const UNMATCHED: Record<string, number> = {
  "browser-apis/web-workers#2": 1, // "in …ms"
  "dom-and-events/custom-events-and-event-target#1": 1, // three lines joined with " / "
  "dom-and-events/dom-manipulation#4": 1, // https://app.example.com
  "hoisting/undefined-and-undeclared#3": 1, // depends on an implicit global from the section before
  "rendering-performance/core-web-vitals-and-performance#2": 1, // "true in browsers"
  "rendering-performance/rendering-pipeline#1": 1, // "loading | interactive | complete"
  "rendering-performance/request-animation-frame-and-layout-thrashing#3": 1, // "~30 frames"
};

for (const lesson of lessons) {
  test(`page snippets run: ${lesson.key}`, async ({ page }) => {
    await page.goto(`/learn/${lesson.key}/`);
    const problems: string[] = [];
    for (const s of lesson.sections) {
      const key = `${lesson.key}#${s.n}`;
      const card = page.locator("figure.code-block", { has: page.getByRole("button", { name: `Run: ${s.n}. ${s.title}`, exact: true }).or(page.getByRole("button", { name: `Run: ${s.title}`, exact: true })) }); // prettier-ignore
      await card.getByRole("button", { name: /^Run: / }).click();
      await expect(card.getByText(/^\d+ ms$/)).toBeVisible({ timeout: 10_000 });
      const missing = card.getByText("(not seen)");
      const allowed = UNMATCHED[key] ?? 0;
      await expect.poll(() => missing.count(), { timeout: 8000 }).toBeLessThanOrEqual(allowed).catch(() => {}); // prettier-ignore
      const unseen = await missing.count();
      if (unseen !== allowed) problems.push(`${key}: ${unseen} unseen\n${await missing.locator("..").allTextContents()}\nGOT ${await card.getByRole("list", { name: "Console output" }).allTextContents()}`); // prettier-ignore
      const error = card.getByRole("alert");
      if (await error.count()) problems.push(`${key}: ${await error.textContent()}`);
    }
    expect(problems.join("\n\n")).toBe("");
  });
}
