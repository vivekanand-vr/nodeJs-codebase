import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import type { CourseIndex } from "../src/lib/content/types";

const course = JSON.parse(readFileSync("content/generated/course.json", "utf8")) as CourseIndex;
const lessons = course.tracks.flatMap((t) => t.modules.flatMap((m) => m.lessons));

test("course map → module → lesson navigation", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Start learning" }).click();
  await expect(page).toHaveURL(/\/learn\/$/);
  await expect(page.getByRole("heading", { level: 2, name: "JavaScript Foundations" })).toBeVisible();

  await page.getByRole("link", { name: /Values & Types/ }).click();
  await expect(page).toHaveURL(/\/learn\/values-and-types\/$/);
  await page.getByRole("link", { name: /Data Types in JavaScript/ }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Data Types in JavaScript" })).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Breadcrumb" })).toContainText("1.2 Values & Types");
  await expect(page.getByRole("heading", { name: "Theory" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Key takeaways" })).toBeVisible();

  await page.getByRole("link", { name: /^Next/ }).click();
  await expect(page).toHaveURL(/\/learn\/values-and-types\/typeof\/$/);
});

test("code is syntax-highlighted and follows the theme", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/learn/promises/promise-internals/");
  const keyword = page.locator(".code-block .shiki span", { hasText: /^const$/ }).first();
  await expect(keyword).toBeVisible();
  const darkColor = await keyword.evaluate((el) => getComputedStyle(el).color);

  await page.getByTestId("theme-toggle").click(); // system → dark
  await page.getByTestId("theme-toggle").click(); // dark → light
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  const lightColor = await keyword.evaluate((el) => getComputedStyle(el).color);
  expect(lightColor).not.toBe(darkColor);
});

test("project lessons walk through files with a tree", async ({ page }) => {
  await page.goto("/learn/production-express-ts/express-typescript-template/");
  const tree = page.getByRole("navigation", { name: "Project tree" });
  await expect(tree.getByRole("button")).toHaveCount(15);
  await expect(page.locator("figcaption", { hasText: "package.json" })).toBeVisible();
  await tree.getByRole("button", { name: "server.ts" }).click();
  await expect(page.locator("figcaption", { hasText: "src/server.ts" })).toBeVisible();
  await expect(page.locator("figcaption", { hasText: "package.json" })).toBeHidden();
  await page.getByRole("button", { name: "Next file" }).click();
  await expect(page.locator("figcaption", { hasText: "src/config/index.ts" })).toBeVisible();
});

test(`all ${lessons.length} lessons are exported and render`, async ({ request }) => {
  expect(lessons.length).toBe(course.totals.lessons);
  for (const l of lessons) {
    const res = await request.get(`/learn/${l.moduleId}/${l.slug}/`);
    expect(res.status(), l.key).toBe(200);
    const html = await res.text();
    expect(html, l.key).toContain('class="shiki');
  }
});

test("a module page offers its boss challenge", async ({ page }) => {
  await page.goto("/learn/promises/");
  await expect(page.getByRole("heading", { name: "Boss challenge" })).toBeVisible();
  await expect(page.getByText("Boss", { exact: true })).toBeVisible();
});
