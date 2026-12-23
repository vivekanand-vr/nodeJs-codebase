import { describe, expect, it } from "vitest";
import { cueFor } from "./sound";

const answer = { type: "minicheck", lessonKey: "a/b", questionId: "q", correct: true } as const;

describe("cueFor", () => {
  it("follows the answer", () => {
    expect(cueFor(answer, [])).toBe("correct");
    expect(cueFor({ ...answer, correct: false }, [])).toBe("wrong");
  });
  it("prefers bigger news", () => {
    expect(cueFor(answer, [{ type: "achievement", id: "x" }])).toBe("reward");
    expect(
      cueFor(answer, [
        { type: "achievement", id: "x" },
        { type: "level-up", level: 2, rank: "r", rankChanged: false },
      ]),
    ).toBe("level-up");
  });
  it("is silent for totals and visits", () => {
    expect(cueFor({ type: "quiz-finish", bestKey: "k", score: 1, correct: 3, total: 4 }, [])).toBeNull();
  });
});
