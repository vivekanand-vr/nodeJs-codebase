import { describe, expect, it } from "vitest";
import { withBase } from "./base-path";

describe("withBase", () => {
  it("prefixes root-relative paths with the base path", () => {
    expect(withBase("/content/lessons.json", "/nodeJs-codebase")).toBe("/nodeJs-codebase/content/lessons.json");
  });
  it("handles a missing leading slash and a trailing slash on the base", () => {
    expect(withBase("sounds/ok.mp3", "/repo/")).toBe("/repo/sounds/ok.mp3");
  });
  it("is a no-op locally (empty base)", () => {
    expect(withBase("/favicon.ico", "")).toBe("/favicon.ico");
  });
  it("leaves absolute and protocol-relative URLs untouched", () => {
    expect(withBase("https://cdn.example.com/a.js", "/repo")).toBe("https://cdn.example.com/a.js");
    expect(withBase("//cdn.example.com/a.js", "/repo")).toBe("//cdn.example.com/a.js");
    expect(withBase("data:image/png;base64,xx", "/repo")).toBe("data:image/png;base64,xx");
  });
});
