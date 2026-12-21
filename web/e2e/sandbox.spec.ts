import { expect, test, type Page } from "@playwright/test";

const LESSON = "/learn/functions-1/functions/";

const dock = (page: Page) => page.getByRole("region", { name: "Code editor" });

test("a lesson snippet runs in the browser and matches its // Output comments", async ({ page }) => {
  await page.goto(LESSON);
  await page.getByRole("button", { name: /^Run: 2\./ }).click();
  const output = page.getByRole("list", { name: "Console output" }).first();
  await expect(output).toContainText("8");
  await expect(page.getByText("1/1 seen").first()).toBeVisible();
});

test("an infinite loop is stopped instead of freezing the page", async ({ page }) => {
  await page.goto(LESSON);
  await page.getByRole("button", { name: "Open in editor" }).first().click();
  const editor = dock(page);
  await expect(editor).toBeVisible();
  await setCode(page, "while (true) {}");
  await editor.getByRole("button", { name: /▶ Run/ }).click();
  await expect(editor.getByRole("alert")).toContainText(/infinite loop/, { timeout: 20_000 });
});

test("a challenge fails with the starter code and passes with the solution", async ({ page }) => {
  await page.goto(LESSON);
  await page
    .getByRole("button", { name: /Solve in editor/ })
    .first()
    .click();
  const editor = dock(page);
  await expect(editor).toBeVisible();

  await editor.getByRole("button", { name: /Run tests/ }).click();
  await expect(editor.getByText(/tests passed/)).toBeVisible();
  await expect(editor.getByRole("status")).toHaveCount(0);
  await expect(editor.getByRole("list", { name: "Test results" })).toContainText("failed");

  await editor.getByRole("button", { name: "Solution" }).click();
  await editor.getByRole("button", { name: "Yes" }).click();
  await editor.getByRole("button", { name: /Run tests/ }).click();
  await expect(editor.getByRole("status")).toContainText("Challenge passed");

  // The draft survives a reload.
  await page.reload();
  await expect(page.getByRole("button", { name: /Continue in editor/ }).first()).toBeVisible();
});

test("the dock can be minimized and restored", async ({ page }) => {
  await page.goto(LESSON);
  await page.getByRole("button", { name: "Open in editor" }).first().click();
  await dock(page).getByRole("button", { name: "Minimize editor" }).click();
  await expect(dock(page)).toBeHidden();
  await page.getByRole("button", { name: /^✎ Editor ·/ }).click();
  await expect(dock(page)).toBeVisible();
});

/** Replace the editor contents in one insert (typing would trigger autocomplete and auto-closing). */
async function setCode(page: Page, code: string) {
  const lines = dock(page).locator(".monaco-editor .view-lines");
  await lines.waitFor();
  await lines.click();
  await page.keyboard.press("ControlOrMeta+A");
  await page.keyboard.press("Delete");
  await page.keyboard.insertText(code);
}
