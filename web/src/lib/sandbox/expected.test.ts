import { describe, expect, it } from "vitest";
import { compareOutput } from "./expected";

describe("compareOutput", () => {
  it("matches Node formatting against hand-written comments", () => {
    const r = compareOutput(
      [
        "[2, 4]",
        "'hello'",
        "3  (because of hoisting)",
        "a / b",
        "Count: 1 … Count: 3",
        "Cannot convert x",
        "{ a: 1, b: 2 }",
      ],
      [
        "[ 2, 4 ]",
        "hello",
        "3",
        "a",
        "b",
        "Count: 1",
        "Count: 2",
        "Count: 3",
        "TypeError: Cannot convert x",
        "{\n  a: 1,\n  b: 2\n}",
      ],
    );
    expect(r.items.filter((i) => !i.matched)).toEqual([]);
  });

  it("reports what didn't show up", () => {
    const r = compareOutput(["1", "2", "3"], ["1", "3"]);
    expect(r).toMatchObject({ matched: 2, total: 3 });
    expect(r.items[1]).toEqual({ text: "2", matched: false });
  });
});
