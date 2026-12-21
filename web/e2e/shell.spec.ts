import { expect, test } from "@playwright/test";

test("home renders the themed shell", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Main" })).toBeVisible();
  await expect(page.getByText("Guess the Output").first()).toBeVisible();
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
