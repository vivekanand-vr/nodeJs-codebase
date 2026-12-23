import { expect, test, type Page } from "@playwright/test";

const LESSON = "/learn/functions-1/functions/";
const dock = (page: Page) => page.getByRole("region", { name: "Code editor" });
const pill = (page: Page) => page.getByTestId("xp-pill");

async function solveChallenge(page: Page, index: number) {
  await page
    .getByRole("button", { name: /(Solve|Continue) in editor/ })
    .nth(index)
    .click();
  const editor = dock(page);
  await editor.getByRole("button", { name: "Solution" }).click();
  await editor.getByRole("button", { name: "Yes" }).click();
  await editor.getByRole("button", { name: /Run tests/ }).click();
  await expect(editor.getByRole("status")).toContainText("Challenge passed");
}

test("running a snippet earns XP and a badge, and it survives a reload", async ({ page }) => {
  await page.goto(LESSON);
  await expect(pill(page)).toContainText("0 XP");
  await page.getByRole("button", { name: /^Run: 2\./ }).click();
  await expect(pill(page)).toContainText("2 XP");
  await expect(page.getByRole("list", { name: "Notifications" })).toContainText("Hello, console");

  // a second run of the same snippet gives nothing
  await page.getByRole("button", { name: /^Run: 2\./ }).click();
  await expect(page.getByRole("list", { name: "Console output" }).first()).toBeVisible();
  await expect(pill(page)).toContainText("2 XP");

  await page.reload();
  await expect(pill(page)).toContainText("2 XP");
  await expect(page.getByTestId("lesson-status")).toHaveText("In progress");
});

test("reading, running and passing the required challenges completes the lesson", async ({ page }) => {
  await page.goto(LESSON);
  const checklist = page.getByTestId("lesson-checklist");
  await page.getByRole("button", { name: /^Run: 1\./ }).click();
  await solveChallenge(page, 0);
  await dock(page).getByRole("button", { name: "Minimize editor" }).click();
  await solveChallenge(page, 1);
  await dock(page).getByRole("button", { name: "Minimize editor" }).click();
  await solveChallenge(page, 2);
  await dock(page).getByRole("button", { name: "Minimize editor" }).click();
  await expect(checklist).toContainText("(3/3)");

  await page.getByTestId("read-marker").scrollIntoViewIfNeeded();
  // the lesson is not complete until the mini-check has been answered, rightly or not
  await expect(page.getByTestId("lesson-status")).toHaveText("In progress");
  for (const question of await page.getByTestId("mini-question").all())
    await question.getByRole("group", { name: "Answer options" }).locator("button").first().click();
  await expect(page.getByTestId("lesson-status")).toContainText("Completed");
  await expect(checklist).toContainText("Lesson complete");
  // every challenge passed, but with solutions → ★★ (and no challenge XP)
  await expect(page.getByTestId("lesson-status").getByLabel("2 of 3 stars")).toBeVisible();

  await page.goto("/learn/functions-1/");
  await expect(
    page.getByRole("link", { name: /Functions in JavaScript/ }).getByRole("img", { name: /of 3 stars/ }),
  ).toBeVisible();
  await page.goto("/");
  await expect(page.getByTestId("dashboard")).toBeVisible();
  await expect(page.getByTestId("dashboard")).toContainText("Up next");
});

test("a level-up opens the celebration dialog", async ({ page }) => {
  await page.goto("/");
  await page.evaluate(() =>
    localStorage.setItem(
      "jslearn:v1:profile",
      JSON.stringify({ state: { xp: 99, streak: {}, activity: {}, achievements: {}, settings: {} }, version: 1 }),
    ),
  );
  await page.goto(LESSON);
  await page.getByRole("button", { name: /^Run: 2\./ }).click();
  const dialog = page.getByRole("dialog", { name: /reached level 2/ });
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: /Keep going/ }).click();
  await expect(dialog).toBeHidden();
  await expect(pill(page)).toContainText("LV 2");
});

test("profile: export, reset and import round-trip", async ({ page }) => {
  await page.goto(LESSON);
  await page.getByRole("button", { name: /^Run: 2\./ }).click();
  await expect(pill(page)).toContainText("2 XP");
  await pill(page).click();
  await expect(page).toHaveURL(/\/profile\/$/);
  await expect(page.getByTestId("profile-xp")).toContainText("2 XP");
  await expect(page.getByText("Hello, console (unlocked)")).toBeAttached();

  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: /Export progress/ }).click();
  const file = await (await download).path();

  await page.getByRole("button", { name: /Reset progress/ }).click();
  await page.getByRole("button", { name: "Yes, reset everything" }).click();
  await expect(page.getByTestId("profile-xp")).toContainText("Level 1 · 0 XP");

  await page.getByTestId("import-file").setInputFiles(file);
  await expect(page.getByRole("alertdialog")).toContainText("2 XP · 0 lessons completed");
  await page.getByRole("button", { name: "Import and replace" }).click();
  await expect(page.getByTestId("profile-xp")).toContainText("2 XP");
});

test("a damaged backup is rejected", async ({ page }) => {
  await page.goto("/profile/");
  await page.getByTestId("import-file").setInputFiles({
    name: "bad.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify({ format: "jslearn-backup", version: 1, data: { x: 1 }, checksum: "0" })),
  });
  await expect(page.getByRole("status")).toContainText("checksum");
});
