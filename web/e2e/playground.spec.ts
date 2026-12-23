import { expect, test, type Page } from "@playwright/test";

const preview = (page: Page) => page.getByTestId("preview").frameLocator("iframe");
const consoleOutput = (page: Page) => page.getByRole("list", { name: "Console output" });

test("a web page runs, stays interactive, and can't reach the site's storage", async ({ page }) => {
  await page.goto("/playground/");
  await page.getByLabel("File type").selectOption("web");
  await page.getByRole("button", { name: "Run", exact: true }).click();
  await expect(page.getByText(/^\d+ ms$/)).toBeVisible(); // the script has run
  await preview(page).getByRole("button", { name: "Clicks: 0" }).click();
  await expect(consoleOutput(page)).toContainText("click 1");

  await expect(page.getByTestId("preview").locator("iframe")).toHaveAttribute("sandbox", "allow-scripts allow-forms");
  const frame = page.frames().find((f) => f.parentFrame())!;
  expect(await frame.evaluate(() => Object.keys(localStorage))).toEqual([]);
  expect(await frame.evaluate(() => { try { return !!window.parent.document; } catch { return false; } })).toBe(false); // prettier-ignore
});

test("an infinite loop in a page is stopped", async ({ page }) => {
  await page.goto("/playground/");
  await page.getByLabel("File type").selectOption("web");
  await page.locator(".monaco-editor .view-lines").click();
  await page.keyboard.press("ControlOrMeta+A");
  await page.keyboard.press("Delete");
  await page.keyboard.insertText("while (true) {}");
  await page.keyboard.press("ControlOrMeta+Enter");
  await expect(page.getByRole("alert").filter({ hasText: "infinite loop" })).toBeVisible({ timeout: 15_000 });
});

test("files are saved, shared by link, and a shared link doesn't run by itself", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/playground/");
  await page.getByLabel("File name").fill("demo");
  await page.getByLabel("File name").press("Enter");
  await page.locator(".monaco-editor .view-lines").click();
  await page.keyboard.press("ControlOrMeta+Home");
  await page.keyboard.insertText("console.log('shared');\n");
  await page.getByRole("button", { name: "Run", exact: true }).click();
  await expect(consoleOutput(page)).toContainText("shared");
  await page.getByRole("button", { name: "Share link" }).click();
  await expect(page.getByRole("status").first()).toContainText("Link copied");
  const url = await page.evaluate(() => navigator.clipboard.readText());

  await page.evaluate(() => localStorage.removeItem("jslearn:v1:playground"));
  await page.goto("/");
  await page.goto(url);
  await expect(page.getByLabel("File", { exact: true })).toContainText("demo");
  await expect(consoleOutput(page)).toHaveCount(0);
  await page.reload();
  await expect(page.getByLabel("File name")).toHaveValue("demo");
});

test("the command palette opens a lesson and changes a setting", async ({ page }) => {
  await page.goto("/");
  await page.keyboard.press("ControlOrMeta+k");
  const box = page.getByRole("combobox");
  await box.fill("dom selecting");
  await expect(page.getByRole("option").first()).toContainText(/DOM/i);
  await box.press("Enter");
  await expect(page).toHaveURL(/dom-manipulation/);

  await page.getByRole("button", { name: /^Search/ }).click();
  await box.fill("theme light");
  await box.press("Enter");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
});

test.describe("on a phone", () => {
  test.use({ viewport: { width: 390, height: 800 }, hasTouch: true, isMobile: true });

  test("the editor fills the screen and has a symbol bar", async ({ page }) => {
    await page.goto("/learn/functions-1/functions/");
    await page.getByRole("button", { name: "Open in editor" }).first().click();
    const dock = page.getByRole("region", { name: "Code editor" });
    expect((await dock.boundingBox())!.height).toBe(800);
    const area = dock.getByRole("textbox", { name: "Code editor" });
    await area.fill("console.log(1 + 1)");
    await dock.getByRole("button", { name: ";", exact: true }).click();
    await expect(area).toHaveValue("console.log(1 + 1);");
    await dock.getByRole("button", { name: "Run", exact: true }).click();
    await expect(dock.getByRole("list", { name: "Console output" })).toContainText("2");
  });
});
