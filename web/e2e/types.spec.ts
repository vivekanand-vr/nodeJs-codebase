import { devices, expect, test, type Page } from "@playwright/test";
import { bossByModule, challengesByLesson } from "../content/challenges/index.ts";
import { buildTypeProgram, gradeTypes, needsTypeCheck } from "../src/lib/typecheck/program.ts";

const ARENA = "/learn/type-challenges/type-challenges/";

const dock = (page: Page) => page.getByRole("region", { name: "Code editor" });

/** The first arena puzzle: the starter is rejected, the solution passes. */
async function solveFirstPuzzle(page: Page) {
  await page.goto(ARENA);
  await page
    .getByRole("button", { name: /Solve in editor/ })
    .first()
    .click();
  const editor = dock(page);
  await editor.getByRole("button", { name: /Run tests/ }).click();
  await expect(editor.getByRole("list", { name: "Test results" })).toContainText("TS2344", { timeout: 20_000 });
  await expect(editor.getByRole("status")).toHaveCount(0);

  await editor.getByRole("button", { name: "Solution" }).click();
  await editor.getByRole("button", { name: "Yes" }).click();
  await editor.getByRole("button", { name: /Run tests/ }).click();
  await expect(editor.getByRole("status")).toContainText("Challenge passed", { timeout: 20_000 });
}

test("a type puzzle is graded by the type checker", async ({ page }) => {
  await solveFirstPuzzle(page);
});

test.describe("on a phone", () => {
  const { viewport, hasTouch, isMobile, userAgent } = devices["Pixel 7"];
  test.use({ viewport, hasTouch, isMobile, userAgent });

  test("type puzzles are still checked without the Monaco editor", async ({ page }) => {
    await solveFirstPuzzle(page);
    await expect(page.locator(".monaco-editor")).toHaveCount(0);
  });
});

test("Monaco agrees with tsc on every TypeScript challenge", async ({ page }) => {
  test.setTimeout(300_000);
  const all = [...Object.values(challengesByLesson).flat(), ...Object.values(bossByModule)].filter(needsTypeCheck);
  const jobs = all.flatMap((c) => [c.solution, c.starterCode].map((code, i) => ({ c, code, solution: i === 0 })));
  await page.goto("/learn/type-challenges/type-challenges/");
  await page
    .getByRole("button", { name: /Solve in editor/ })
    .first()
    .click();
  await page
    .getByRole("region", { name: "Code editor" })
    .getByRole("button", { name: /Run tests/ })
    .click();
  await expect(page.getByRole("list", { name: "Test results" })).toBeVisible({ timeout: 20_000 });
  const results = await page.evaluate(
    async (sources) => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const monaco = (window as any).monaco;
      const out = [];
      let n = 0;
      for (const source of sources) {
        const uri = monaco.Uri.parse(`file:///parity/${++n}.ts`);
        const model = monaco.editor.createModel(source, "typescript", uri);
        const worker = await (await monaco.typescript.getTypeScriptWorker())(uri);
        const a = await worker.getSyntacticDiagnostics(uri.toString());
        const b = await worker.getSemanticDiagnostics(uri.toString());
        out.push(
          [...a, ...b].map((d, i) => ({
            code: d.code,
            message: typeof d.messageText === "string" ? d.messageText : d.messageText.messageText,
            line: d.start === undefined ? 0 : model.getPositionAt(d.start).lineNumber,
            syntax: i < a.length,
          })),
        );
        model.dispose();
      }
      return out;
    },
    jobs.map((j) => buildTypeProgram(j.c, j.code).source),
  );
  const wrong: string[] = [];
  jobs.forEach((j, i) => {
    const failed = gradeTypes(j.c, j.code, results[i]).filter((t) => !t.pass);
    if (j.solution && failed.length) wrong.push(`${j.c.id}: solution rejected: ${failed[0].message}`);
    // starters may also fail only at runtime
    if (!j.solution && !failed.length && !j.c.tests?.length) wrong.push(`${j.c.id}: starter accepted`);
  });
  expect(wrong).toEqual([]);
});
