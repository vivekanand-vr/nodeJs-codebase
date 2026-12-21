import { describe, expect, it } from "vitest";
import { HISTORY_LIMIT, normalizeHistory, normalizeStats } from "./records";
import { validateQuestions } from "./validate";
import { TOPICS } from "../../../content/questions/guess-output/topics";
import { loaders } from "../../../content/questions/guess-output";

describe("normalizeStats", () => {
  it("keeps well-formed entries and repairs the rest", () => {
    const out = normalizeStats({
      "go-coercion-001": { seen: 3, correct: 2, wrong: 1, box: 9, nextDue: 5 },
      "go-this-002": { seen: -4, box: "x" },
      "not-an-id": { seen: 1 },
      "go-scope-003": "junk",
    });
    expect(out["go-coercion-001"]).toEqual({ seen: 3, correct: 2, wrong: 1, box: 5, nextDue: 5 });
    expect(out["go-this-002"]).toEqual({ seen: 0, correct: 0, wrong: 0, box: 1, nextDue: 0 });
    expect(Object.keys(out)).toHaveLength(2);
    expect(normalizeStats(null)).toEqual({});
  });
});

describe("normalizeHistory", () => {
  it("drops bad rows and caps the list", () => {
    const row = (i: number) => ({ at: `2026-06-01T00:00:${String(i % 60).padStart(2, "0")}Z`, mode: "classic", scope: "all", score: i, correct: 1, total: 2, bestCombo: 1, xp: 3, missed: ["go-this-001", 4] }); // prettier-ignore
    const rows = [...Array.from({ length: HISTORY_LIMIT + 20 }, (_, i) => row(i)), { at: "nope", mode: "classic" }, { at: "2026-06-01T00:00:00Z", mode: "chaos" }, 7]; // prettier-ignore
    const out = normalizeHistory(rows);
    expect(out).toHaveLength(HISTORY_LIMIT);
    expect(out.at(-1)?.score).toBe(HISTORY_LIMIT + 19);
    expect(out[0].missed).toEqual(["go-this-001"]);
    expect(normalizeHistory("x")).toEqual([]);
  });
});

describe("the shipped Guess the Output bank", () => {
  it("is structurally valid, with every topic wired up", async () => {
    expect(TOPICS.map((t) => t.id).sort()).toEqual(Object.keys(loaders).sort());
    const all = (await Promise.all(Object.values(loaders).map((load) => load()))).flat();
    expect(validateQuestions(all)).toEqual([]);
    expect(all.length).toBeGreaterThanOrEqual(200);
    for (const t of TOPICS) expect(all.filter((q) => q.id.startsWith("go-") && q.topic === t.id).length).toBeGreaterThanOrEqual(15); // prettier-ignore
    expect(all.filter((q) => q.tags.includes("order")).length).toBeGreaterThanOrEqual(10);
  });
});
