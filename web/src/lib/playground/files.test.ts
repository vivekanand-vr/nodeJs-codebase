import { describe, expect, it } from "vitest";
import { decodeShare, encodeShare, freeName, KINDS, normalizeFiles, starter } from "./files";

describe("playground files", () => {
  it.each(KINDS)("shares a $id file through the URL", ({ id }) => {
    const file = { ...starter(id, "démo ✨"), code: "console.log('ünï → 😀');\n" };
    expect(decodeShare(encodeShare(file))).toEqual(file);
  });

  it("tells a damaged link from an ordinary hash", () => {
    expect(decodeShare("#main")).toBeUndefined();
    expect(decodeShare("#code=%%%")).toBeNull();
    expect(decodeShare("#code=")).toBeNull();
  });

  it("drops malformed and duplicate files", () => {
    const good = { id: "a", ...starter("js", "one") };
    expect(normalizeFiles([good, good, { id: "b", kind: "exe", code: "" }, null, 3])).toEqual([good]);
    expect(normalizeFiles("nope")).toEqual([]);
  });

  it("picks a free name", () => {
    expect(freeName([])).toBe("untitled");
    expect(freeName([{ name: "untitled" }, { name: "untitled 2" }])).toBe("untitled 3");
  });
});
