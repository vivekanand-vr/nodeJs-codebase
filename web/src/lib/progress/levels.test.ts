import { describe, expect, it } from "vitest";
import { addDays, dateKey, daysBetween, parseDateKey } from "./dates";
import { levelForXp, levelProgress, rankFor, xpForLevel } from "./levels";

describe("levels", () => {
  it("follows 100·(n−1)^1.5", () => {
    expect([1, 2, 3, 5, 10].map(xpForLevel)).toEqual([0, 100, 283, 800, 2700]);
  });
  it("maps XP to levels at the thresholds", () => {
    expect(levelForXp(0)).toBe(1);
    expect(levelForXp(99)).toBe(1);
    expect(levelForXp(100)).toBe(2);
    expect(levelForXp(2699)).toBe(9);
    expect(levelForXp(2700)).toBe(10);
    expect(levelForXp(1e9)).toBe(99);
  });
  it("reports progress inside a level", () => {
    expect(levelProgress(150)).toEqual({ level: 2, into: 50, span: 183, toNext: 133 });
  });
  it("names ranks", () => {
    expect(rankFor(1)).toBe("Script Kiddie");
    expect(rankFor(9)).toBe("Closure Crafter");
    expect(rankFor(10)).toBe("Promise Keeper");
    expect(rankFor(80)).toBe("JS Legend");
  });
});

describe("dates", () => {
  it("uses local calendar days", () => {
    expect(dateKey(new Date(2026, 0, 5, 23, 59))).toBe("2026-01-05");
    expect(parseDateKey("2026-03-01").getDate()).toBe(1);
  });
  it("adds days across months and years", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
  });
  it("counts whole days, also across DST changes", () => {
    expect(daysBetween("2026-03-28", "2026-03-30")).toBe(2);
    expect(daysBetween("2026-10-24", "2026-10-26")).toBe(2);
    expect(daysBetween("2026-01-02", "2026-01-01")).toBe(-1);
  });
});
