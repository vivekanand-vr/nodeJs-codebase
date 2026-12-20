import { describe, expect, it } from "vitest";
import { storageKey, THEME_STORAGE_KEY } from "./site";

describe("storage keys", () => {
  it("are brand-neutral and versioned", () => {
    expect(storageKey("progress")).toBe("jslearn:v1:progress");
    expect(THEME_STORAGE_KEY).toBe("jslearn:theme");
  });
});
