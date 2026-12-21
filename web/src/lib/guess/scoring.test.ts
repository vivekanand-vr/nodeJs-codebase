import { describe, expect, it } from "vitest";
import { comboMultiplier, limitSeconds, scoreAnswer, xpForPoints } from "./scoring";

describe("scoring", () => {
  it("steps the combo multiplier at 3, 5 and 10", () => {
    expect([0, 1, 2, 3, 4, 5, 9, 10, 25].map(comboMultiplier)).toEqual([1, 1, 1, 1.5, 1.5, 2, 2, 3, 3]);
  });

  it("adds up to +50% for speed", () => {
    expect(scoreAnswer(1, 1, 0, 30_000)).toMatchObject({ base: 100, bonus: 0, points: 100 });
    expect(scoreAnswer(1, 1, 30_000, 30_000)).toMatchObject({ bonus: 50, points: 150 });
    expect(scoreAnswer(2, 1, 22_500, 45_000)).toMatchObject({ bonus: 50, points: 250 });
    expect(scoreAnswer(3, 1, 30_000, 60_000)).toMatchObject({ bonus: 75, points: 375 });
  });

  it("clamps the time share and multiplies by the combo", () => {
    expect(scoreAnswer(1, 1, 99_000, 30_000).bonus).toBe(50);
    expect(scoreAnswer(1, 1, -5, 30_000).bonus).toBe(0);
    expect(scoreAnswer(2, 5, 0, 45_000).points).toBe(400); // 200 × 2
    expect(scoreAnswer(1, 10, 30_000, 30_000).points).toBe(450); // 150 × 3
    expect(scoreAnswer(1, 3, 0, 0).points).toBe(150); // no limit → no bonus, 1.5×
  });

  it("turns points into XP", () => {
    expect([0, 100, 155, 450].map(xpForPoints)).toEqual([0, 10, 16, 45]);
  });

  it("gives each mode its timer", () => {
    expect([1, 2, 3].map((d) => limitSeconds("classic", d as 1 | 2 | 3, 0))).toEqual([30, 45, 60]);
    expect(limitSeconds("ordering", 2, 0)).toBe(60);
    expect(limitSeconds("blitz", 3, 0)).toBe(15);
  });

  it("shrinks the Survival timer every 5 correct answers, down to a floor", () => {
    expect([0, 4, 5, 9, 10, 50].map((n) => limitSeconds("survival", 1, n))).toEqual([30, 30, 27, 27, 24, 8]);
  });
});
