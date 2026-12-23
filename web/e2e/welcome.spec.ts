import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test.use({ storageState: { cookies: [], origins: [] } }); // a first visit; the other specs skip the welcome

for (const width of [1280, 390]) {
  test(`the welcome shows once and closes only from its last slide (${width}px)`, async ({ page }) => {
    await page.setViewportSize({ width, height: 740 });
    await page.goto("/");
    const dialog = page.getByRole("dialog");
    await expect(dialog.getByRole("heading")).toContainText("Welcome");
    for (let i = 0; i < 3; i++) await page.keyboard.press("Escape");
    await page.mouse.click(5, 5);
    await expect(dialog).toBeVisible();

    const audit = async () => {
      await page.addStyleTag({ content: "* { transition: none !important; animation: none !important }" });
      const { violations } = await new AxeBuilder({ page }).include("dialog").analyze();
      expect(violations.map((v) => v.id)).toEqual([]);
    };
    await expect(dialog.getByRole("button", { name: "Start learning" })).toHaveCount(0);
    await audit();
    await dialog.getByRole("button", { name: "Next" }).click();
    await expect(dialog.getByRole("heading")).toContainText("Vivekanand");
    await expect(dialog.getByRole("link", { name: /star on GitHub/ })).toHaveAttribute("href", /nodeJs-codebase$/);
    await audit();
    await dialog.getByRole("button", { name: "Next" }).click();
    await expect(dialog).toContainText("Export a backup");
    await audit();
    await dialog.getByRole("button", { name: "Start learning" }).click();
    await expect(dialog).toBeHidden();

    await page.reload();
    await page.waitForLoadState("networkidle");
    await expect(dialog).toBeHidden();
  });
}
