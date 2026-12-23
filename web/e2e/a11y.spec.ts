import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const PAGES = [
  "/",
  "/learn/",
  "/learn/dom-and-events/",
  "/learn/dom-and-events/dom-manipulation/",
  "/learn/production-express-ts/express-typescript-template/",
  "/guess/",
  "/quiz/",
  "/review/",
  "/playground/",
  "/profile/",
];

for (const colorScheme of ["light", "dark"] as const) {
  for (const path of PAGES) {
    test(`no accessibility violations: ${path} (${colorScheme})`, async ({ page }) => {
      await page.emulateMedia({ colorScheme, reducedMotion: "reduce" });
      await page.goto(path);
      await page.waitForLoadState("networkidle");
      await page.addStyleTag({ content: "* { transition: none !important }" }); // no half-faded colours
      const { violations } = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
        .exclude(".monaco-editor") // third-party
        .analyze();
      expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => `${n.target} ${n.any[0]?.message ?? ""}`).slice(0, 4).join(" | ")}`)).toEqual([]); // prettier-ignore
    });
  }
}
