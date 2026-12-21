import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { THEME_STORAGE_KEY } from "@/lib/site";
import { resolveTheme } from "@/lib/theme/theme-script";
import { ThemeToggle } from "./ThemeToggle";

function mockSystemDark(dark: boolean) {
  window.matchMedia = vi.fn().mockImplementation((query: string) => ({
    matches: dark && query.includes("dark"),
    media: query,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
}

beforeEach(() => {
  document.documentElement.removeAttribute("data-theme");
  document.documentElement.removeAttribute("data-theme-pref");
});

describe("resolveTheme", () => {
  it("follows the OS only for the system preference", () => {
    expect(resolveTheme("system", true)).toBe("dark");
    expect(resolveTheme("system", false)).toBe("light");
    expect(resolveTheme("light", true)).toBe("light");
  });
});

describe("<ThemeToggle>", () => {
  it("cycles system → dark → light and persists the choice", async () => {
    mockSystemDark(false);
    const user = userEvent.setup();
    await act(async () => render(<ThemeToggle />));
    const button = screen.getByTestId("theme-toggle");
    expect(button).toHaveTextContent("System");

    await user.click(button);
    expect(document.documentElement.dataset.theme).toBe("dark");
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe("dark");
    expect(button).toHaveAccessibleName("Theme: Dark. Switch to Light");

    await user.click(button);
    expect(document.documentElement.dataset.theme).toBe("light");
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe("light");

    await user.click(button);
    expect(document.documentElement.dataset.theme).toBe("light"); // system → OS is light
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe("system");
  });
});
