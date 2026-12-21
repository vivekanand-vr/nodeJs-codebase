import { describe, expect, it } from "vitest";
import { BOX_DAYS, updateStat, weightFor } from "./srs";

const NOW = Date.UTC(2026, 5, 1);
const DAY = 86_400_000;

describe("spaced repetition", () => {
  it("moves up a box per correct answer and schedules the next review", () => {
    let s = updateStat(undefined, true, NOW);
    expect(s).toMatchObject({ seen: 1, correct: 1, wrong: 0, box: 2, nextDue: NOW + BOX_DAYS[1] * DAY });
    s = updateStat(s, true, NOW);
    expect(s.box).toBe(3);
    for (let i = 0; i < 6; i++) s = updateStat(s, true, NOW);
    expect(s.box).toBe(5);
    expect(s.nextDue).toBe(NOW + 14 * DAY);
  });

  it("falls back to box 1, due immediately, on a wrong answer", () => {
    const high = { seen: 5, correct: 5, wrong: 0, box: 4 as const, nextDue: NOW + 7 * DAY };
    expect(updateStat(high, false, NOW)).toEqual({ seen: 6, correct: 5, wrong: 1, box: 1, nextDue: NOW });
  });

  it("weights unseen and weak questions higher, and boosts due ones", () => {
    const stat = (box: 1 | 2 | 3 | 5, due: number) => ({ seen: 1, correct: 0, wrong: 0, box, nextDue: due });
    const later = NOW + DAY;
    expect(weightFor(undefined, NOW)).toBe(3);
    expect(weightFor(stat(1, later), NOW)).toBe(3);
    expect(weightFor(stat(2, later), NOW)).toBe(2);
    expect(weightFor(stat(3, later), NOW)).toBe(1);
    expect(weightFor(stat(5, later), NOW)).toBe(1);
    expect(weightFor(stat(2, NOW), NOW)).toBe(4);
    expect(weightFor(stat(5, NOW - 1), NOW)).toBe(2);
  });
});
