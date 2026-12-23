import { expect, test } from "@playwright/test";

test("a Node.js snippet runs on the simulated runtime", async ({ page }) => {
  await page.goto("/learn/core-modules/event-emitter/");
  await page
    .getByRole("button", { name: /^Run: 1\./ })
    .first()
    .click();
  await expect(page.getByRole("list", { name: "Console output" }).first()).toBeVisible();
  await expect(page.getByRole("alert").filter({ hasText: "Uncaught" })).toHaveCount(0);
});

test("a server snippet answers requests from the editor", async ({ page }) => {
  await page.goto("/learn/http-and-rest/plain-rest-api/");
  await page.getByRole("button", { name: "Open in editor" }).first().click();
  const dock = page.getByRole("region", { name: "Code editor" });
  await dock.getByRole("tab", { name: "request" }).click();
  await dock.getByLabel("Path").fill("/todos");
  await dock.getByRole("button", { name: "Send" }).click();
  await expect(dock.getByRole("list", { name: "Responses" })).toContainText("GET /todos");
  await expect(dock.getByRole("list", { name: "Responses" })).toContainText("200");
});
