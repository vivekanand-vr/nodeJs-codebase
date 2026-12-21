import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { contrastPairs, contrastRatio, tokens, type ThemeName } from "./tokens";

const css = readFileSync(resolve(__dirname, "../../app/globals.css"), "utf8");

/** Extract `--name: #hex;` declarations from the block for one theme. */
function cssTokens(theme: ThemeName): Record<string, string> {
  const selector =
    theme === "dark" ? /:root,\s*\[data-theme="dark"\]\s*\{([^}]*)\}/ : /\[data-theme="light"\]\s*\{([^}]*)\}/;
  const block = css.match(selector)?.[1] ?? "";
  return Object.fromEntries(
    [...block.matchAll(/--([\w-]+):\s*(#[0-9a-f]{6})\s*;/gi)].map((m) => [m[1], m[2].toUpperCase()]),
  );
}

describe.each(["dark", "light"] as const)("%s theme", (theme) => {
  it("globals.css matches tokens.ts", () => {
    const fromCss = cssTokens(theme);
    for (const [name, value] of Object.entries(tokens[theme])) {
      expect(fromCss[name], `--${name}`).toBe(value.toUpperCase());
    }
  });

  it.each(contrastPairs)("%s on %s meets %s:1 (WCAG AA)", (fg, bg, min) => {
    const ratio = contrastRatio(tokens[theme][fg], tokens[theme][bg]);
    expect(ratio).toBeGreaterThanOrEqual(min);
  });
});

it("neon yellow text on the light background would fail — that's why light mode uses accent-text", () => {
  expect(contrastRatio(tokens.light.accent, tokens.light.bg)).toBeLessThan(4.5);
});
