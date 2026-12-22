import { expect, test, type Page } from "@playwright/test";
import { quizLoaders } from "../content/questions/quiz/index.ts";
import type { QuizQuestion } from "../src/lib/quiz/types.ts";

const bank = async (): Promise<QuizQuestion[]> => (await Promise.all(quizLoaders.map((l) => l()))).flat();
const plain = (text: string) => text.replace(/[`\s]/g, "");

/** The question on screen, matched by its prompt, code and options (all are shuffled or repeated). */
async function shown(page: Page, all: QuizQuestion[]) {
  const prompt = plain(await page.locator("main h2").first().innerText());
  const code = page.getByLabel("Code", { exact: true });
  const codeText = (await code.count()) ? plain(await code.first().innerText()) : null;
  const text = plain(await page.locator("main").innerText());
  const q = all.find(
    (x) =>
      plain(x.prompt) === prompt &&
      (x.kind === "line" || plain(x.code ?? "") === (codeText ?? "")) &&
      x.options.every((o) => text.includes(plain(o))),
  );
  if (!q) throw new Error(`question not found: ${prompt}`);
  return q;
}

/** Answer the question on screen, rightly or wrongly, whatever its kind. */
async function respond(page: Page, q: QuizQuestion, right: boolean) {
  const options = page.getByRole("group", { name: "Answer options" }).locator("button");
  const option = (i: number) => options.filter({ has: page.locator("span", { hasText: exactly(q.options[i]) }) });
  if (q.kind === "line") {
    const wrong = q.answer[0] === 1 ? 2 : 1;
    await page
      .getByRole("group", { name: "Code lines" })
      .locator("button")
      .nth((right ? q.answer[0] : wrong) - 1)
      .click();
  } else if (q.kind === "match") {
    const n = q.options.length;
    for (let i = 0; i < n; i++)
      await page
        .getByRole("combobox")
        .nth(i)
        .selectOption(String(right ? i : (i + 1) % n));
    await page.getByRole("button", { name: "Submit answer" }).click();
  } else if (q.kind === "multi") {
    const picks = right ? q.answer : [q.options.findIndex((_, i) => !q.answer.includes(i))];
    for (const i of picks) await option(i).click();
    await page.getByRole("button", { name: "Submit answer" }).click();
  } else {
    await option(right ? q.answer[0] : q.options.findIndex((_, i) => i !== q.answer[0])).click();
  }
}
const exactly = (s: string) => new RegExp(`^${s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`);

test("set up a quiz from the lobby and finish it with every answer right", async ({ page }) => {
  const all = await bank();
  await page.goto("/quiz/");
  await expect(page.getByRole("radio", { name: "Off" })).toBeInViewport(); // settings need no scrolling
  await page.getByRole("button", { name: "Choose specific topics" }).click();
  const picker = page.getByRole("dialog", { name: "Choose topics" });
  await picker.getByRole("button", { name: "Async II — Promises" }).click();
  await picker.getByRole("button", { name: "Done" }).click();
  await expect(picker).toBeHidden();
  await page.getByRole("radio", { name: "Off" }).click();
  await page.getByRole("button", { name: "Start quiz" }).click();
  await expect(page).toHaveURL(/\/quiz\/play\/\?.*modules=promises/);

  for (let i = 0; i < 10; i++) {
    await respond(page, await shown(page, all), true);
    await expect(page.getByTestId("feedback")).toContainText("Correct");
    await page.getByTestId("next").click();
  }
  const results = page.getByTestId("results");
  await expect(results).toContainText("10 of 10 correct");
  await expect(results).toContainText("Promises");
  await expect(page.getByTestId("xp-pill")).toHaveAttribute("aria-label", /\b[1-9]\d* XP/);
});

test("exam mode stays quiet until the end, then missed questions reach the review deck", async ({ page }) => {
  const all = await bank();
  await page.goto("/quiz/play/?mode=exam&modules=coercion&diff=mixed&n=10&t=0&seed=exam");
  for (let i = 0; i < 10; i++) {
    await expect(page.getByText(`Question ${i + 1} / 10`)).toBeVisible();
    await respond(page, await shown(page, all), false);
    await expect(page.getByTestId("feedback")).toHaveCount(0);
  }
  await expect(page.getByTestId("results")).toContainText("0 of 10 correct");
  await expect(page.getByRole("link", { name: "Retry 10 missed" })).toBeVisible();

  await page.goto("/review/");
  await expect(page.getByTestId("due-count")).toContainText("10 due today");
  await page.getByRole("button", { name: "Review 10 due" }).click();
  await respond(page, await shown(page, all), true);
  await expect(page.getByTestId("feedback")).toContainText("Correct");
});

test("a passed placement quiz unlocks the track on the course map", async ({ page }) => {
  const all = await bank();
  await page.goto("/learn/");
  const lock = page.getByTestId("track-lock").first();
  await expect(lock).toContainText("Recommended after");
  await lock.getByRole("button", { name: /placement quiz/ }).click();
  for (let i = 0; i < 10; i++) {
    await expect(page.getByText(`Question ${i + 1} / 10`)).toBeVisible();
    await respond(page, await shown(page, all), true);
  }
  await expect(page.getByTestId("results")).toContainText("Passed");
  await page.goto("/learn/");
  await expect(page.getByText("Unlocked by placement quiz")).toBeVisible();
});
