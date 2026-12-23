import { expect, test } from "@playwright/test";

test("home renders the themed shell", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Main" })).toBeVisible();
  await expect(page.getByText("Guess the Output").first()).toBeVisible();
});

test("credits the author and links to the repository", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("contentinfo")).toContainText("Built by Vivekanand Vernekar");
  const repo = "https://github.com/vivekanand-vr/nodeJs-codebase";
  await expect(page.getByRole("link", { name: "Star on GitHub" })).toHaveAttribute("href", repo);
  await expect(page.getByRole("link", { name: "Star this project on GitHub" })).toHaveAttribute("href", repo);
});

test("theme follows the OS preference by default", async ({ browser }) => {
  for (const colorScheme of ["dark", "light"] as const) {
    const page = await browser.newPage({ colorScheme });
    await page.goto("/");
    await expect(page.locator("html")).toHaveAttribute("data-theme", colorScheme);
    await page.close();
  }
});

test("chosen theme persists across reloads without a flash", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/");
  const toggle = page.getByTestId("theme-toggle");
  await toggle.click(); // system → dark
  await toggle.click(); // dark → light
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");

  // Record data-theme as soon as <html> exists, before hydration: must already be "light".
  await page.addInitScript(() => {
    new MutationObserver((_, obs) => {
      const t = document.documentElement?.getAttribute("data-theme");
      if (t && document.body) {
        (window as unknown as { __firstTheme: string }).__firstTheme = t;
        obs.disconnect();
      }
    }).observe(document, { childList: true, subtree: true });
  });
  await page.reload();
  expect(await page.evaluate(() => (window as unknown as { __firstTheme: string }).__firstTheme)).toBe("light");
});

test("skip link moves focus to main content", async ({ page }) => {
  await page.goto("/");
  await page.keyboard.press("Tab");
  const skip = page.getByRole("link", { name: "Skip to content" });
  await expect(skip).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.locator("#main")).toBeFocused();
});

test("on a phone the sidebar folds into a menu", async ({ browser }) => {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await page.goto("/");
  const nav = page.getByRole("navigation", { name: "Main" });
  await expect(nav).toBeHidden();
  await page.getByRole("button", { name: "Open menu" }).click();
  await expect(nav).toBeVisible();
  await nav.getByRole("link", { name: "Guess the Output" }).click();
  await expect(page).toHaveURL(/\/guess\/$/);
  await expect(nav).toBeHidden();
  await page.close();
});
