import { expect, test, type Page } from "@playwright/test";
import { loaders } from "../content/questions/guess-output/index.ts";
import type { GuessQuestion } from "../src/lib/guess/types.ts";

const bank = async (): Promise<GuessQuestion[]> => (await Promise.all(Object.values(loaders).map((l) => l()))).flat();

/** The question on screen, found by its code (the page shows options in a shuffled order). */
async function shown(page: Page, all: GuessQuestion[]) {
  const code = (await page.getByLabel("Code", { exact: true }).innerText()).trim();
  const q = all.find((x) => x.code === code);
  if (!q) throw new Error(`question not found for:\n${code}`);
  return q;
}
const optionButton = (page: Page, text: string) =>
  page.getByRole("group", { name: "Answer options" }).locator("button", { has: page.locator("pre", { hasText: new RegExp(`^${text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`) }) }); // prettier-ignore
const wrongOption = (page: Page, q: GuessQuestion) =>
  optionButton(
    page,
    q.options.find((o) => o !== q.answer)!,
  );

const ROUND = "/guess/play/?mode=classic&topics=coercion&diff=1&n=10&seed=e2e";

test("a perfect classic round scores, earns XP and a badge, and is remembered", async ({ page }) => {
  const all = await bank();
  await page.goto(ROUND);
  for (let i = 0; i < 6; i++) {
    const q = await shown(page, all);
    await optionButton(page, q.answer).click();
    await expect(page.getByTestId("feedback")).toContainText("Correct");
    // the badge toast shows on the first correct answer and disappears after a few seconds
    if (i === 0) await expect(page.getByRole("list", { name: "Notifications" })).toContainText("First guess");
    await page.getByTestId("next").click();
  }
  // the coercion bank has 6 easy questions: the round ends after them
  await expect(page.getByTestId("results")).toBeVisible();
  await expect(page.getByTestId("results")).toContainText("6/6");
  const points = Number((await page.getByTestId("final-score").innerText()).replace(/\D/g, ""));
  expect(points).toBeGreaterThan(600); // 6 × 100 base + speed bonus + combo multipliers
  await expect(page.getByTestId("xp-pill")).not.toContainText("0 XP");

  await page.goto("/guess/");
  await expect(page.getByText("Your record")).toBeVisible();
  await expect(page.getByRole("list", { name: "Recent rounds" })).toContainText("6/6 correct");
});

test("a wrong answer shows the explanation, and ▶ Run it prints the real output", async ({ page }) => {
  const all = await bank();
  await page.goto(ROUND);
  const q = await shown(page, all);
  await wrongOption(page, q).click();
  const feedback = page.getByTestId("feedback");
  await expect(feedback).toContainText("Not quite");
  await expect(optionButton(page, q.answer)).toHaveAttribute("data-status", "correct");
  await expect(feedback).toContainText(q.explanation.replace(/`/g, "").slice(0, 25));

  await feedback.getByRole("button", { name: /Run it/ }).click();
  const lines = page.getByRole("list", { name: "Console output" });
  await expect(lines).toBeVisible();
  const printed = (await lines.locator("li").allInnerTexts()).join("\n");
  expect(printed).toBe(q.answer);
});

test("1–4 answer, N moves on, and a timeout counts as wrong", async ({ page }) => {
  const all = await bank();
  await page.clock.install();
  await page.goto(ROUND);
  await shown(page, all);
  await page.keyboard.press("2");
  await expect(page.getByTestId("feedback")).toBeVisible();
  await page.keyboard.press("n");
  await expect(page.getByTestId("feedback")).toHaveCount(0);

  await page.clock.fastForward(31_000); // past the 30 s easy limit
  await expect(page.getByTestId("feedback")).toContainText("Time's up");
});

test("survival ends after the third wrong answer and offers to retry the misses", async ({ page }) => {
  const all = await bank();
  await page.goto("/guess/play/?mode=survival&topics=equality&diff=mixed&n=10&seed=e2e");
  for (let i = 0; i < 3; i++) {
    const q = await shown(page, all);
    await wrongOption(page, q).click();
    await page.getByTestId("next").click();
  }
  await expect(page.getByTestId("results")).toContainText("Out of lives");
  await expect(page.getByTestId("results")).toContainText("Review what you missed");
  await page.getByRole("link", { name: "Retry 3 missed" }).click();
  await expect(page).toHaveURL(/ids=go-equality-\d{3}%2Cgo-equality-\d{3}%2Cgo-equality-\d{3}/);
  await expect(page.getByLabel("Question number")).toHaveText("Question 1 / 3");
});

test("blitz runs a shared clock and advances by itself", async ({ page }) => {
  const all = await bank();
  await page.goto("/guess/play/?mode=blitz&topics=arrays&diff=mixed&n=10&seed=e2e");
  await expect(page.getByTestId("timer")).toHaveText(/^(9\d|8\d)s$/);
  const first = await shown(page, all);
  await optionButton(page, first.answer).click();
  await expect(page.getByLabel("Question number")).toHaveText("Question 2", { timeout: 4000 });
  expect((await shown(page, all)).id).not.toBe(first.id);
});

test("the lobby filters topics, summarises the round and starts it", async ({ page }) => {
  await page.goto("/guess/");
  const start = page.getByTestId("start-round");
  await expect(start).toBeEnabled();
  await expect(page.getByLabel("Your round")).toContainText("All 13 topics");

  await page.getByRole("button", { name: "Clear" }).click();
  await expect(start).toBeDisabled();
  await expect(page.getByLabel("Your round")).toContainText("Pick at least one topic.");
  await page.getByRole("checkbox", { name: /^this/ }).click();
  await page.getByRole("radio", { name: "Hard" }).click();
  await expect(page.getByLabel("Your round")).toContainText("this");
  await start.click();
  await expect(page).toHaveURL(/mode=classic.*diff=3.*topics=this/);
  await expect(page.getByText("What does this print?")).toBeVisible();
});

test("Event Loop Order uses only the ordering questions", async ({ page }) => {
  await page.goto("/guess/");
  await page.getByRole("radio", { name: /Event Loop Order/ }).click();
  await expect(page.getByRole("checkbox")).toHaveCount(0);
  await expect(page.getByLabel("Your round")).toContainText("Event loop (ordering)");
  await page.getByTestId("start-round").click();
  await expect(page).toHaveURL(/mode=ordering/);
  await expect(page.getByText("What does this print?")).toBeVisible();
});
