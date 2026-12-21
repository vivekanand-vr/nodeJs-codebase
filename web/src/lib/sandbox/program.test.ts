import { describe, expect, it } from "vitest";
import { describeLine, editorCode } from "./program";

const run = {
  program: "const a = 1;\n\n\n\n// snippet\nconsole.log(a);\n\nconsole.log(2);\n\n\nmain();",
  start: 5,
  end: 8,
  muted: [],
  deps: [],
};

describe("program helpers", () => {
  it("collapses blanked gaps but keeps the snippet's own blank lines", () => {
    expect(editorCode(run)).toBe("const a = 1;\n\n// snippet\nconsole.log(a);\n\nconsole.log(2);\n\nmain();\n");
  });
  it("maps program lines to snippet lines", () => {
    expect(describeLine(run, 6)).toBe("line 2 of this snippet");
    expect(describeLine(run, 1)).toBe("line 1 of the lesson file");
    expect(describeLine(run, null)).toBeNull();
  });
});
