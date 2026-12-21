import { describe, expect, it } from "vitest";
import { rng, shuffle } from "./rng";
import { buildQueue, eligible, type SessionConfig } from "./select";
import type { GuessQuestion, TopicId } from "./types";

let n = 0;
const make = (topic: TopicId, difficulty: 1 | 2 | 3, tags: string[] = []): GuessQuestion => {
  n++;
  const id = `go-${topic}-${String(n).padStart(3, "0")}`;
  return { id, topic, difficulty, language: "js", code: "", answer: "a", options: ["a", "b", "c", "d"], explanation: "x", tags }; // prettier-ignore
};
const pool = [
  ...Array.from({ length: 12 }, () => make("coercion", 1)),
  ...Array.from({ length: 12 }, () => make("coercion", 3)),
  ...Array.from({ length: 12 }, () => make("event-loop", 2, ["order"])),
  ...Array.from({ length: 4 }, () => make("event-loop", 2)),
];
const config = (patch: Partial<SessionConfig> = {}): SessionConfig => ({
  mode: "classic",
  topics: [],
  difficulty: "mixed",
  length: 10,
  seed: "s",
  ...patch,
});

describe("seeded random", () => {
  it("replays from a seed and differs between seeds", () => {
    const a = Array.from({ length: 5 }, rng("x"));
    expect(Array.from({ length: 5 }, rng("x"))).toEqual(a);
    expect(Array.from({ length: 5 }, rng("y"))).not.toEqual(a);
    expect(a.every((v) => v >= 0 && v < 1)).toBe(true);
  });
  it("shuffles into a permutation without touching the input", () => {
    const input = [1, 2, 3, 4, 5, 6];
    const out = shuffle(input, rng(1));
    expect([...out].sort()).toEqual(input);
    expect(input).toEqual([1, 2, 3, 4, 5, 6]);
  });
});

describe("question selection", () => {
  it("filters by topic, difficulty and the ordering mode", () => {
    expect(eligible(pool, config({ topics: ["coercion"] }))).toHaveLength(24);
    expect(eligible(pool, config({ topics: ["coercion"], difficulty: 3 }))).toHaveLength(12);
    expect(eligible(pool, config({ mode: "ordering" })).every((q) => q.tags.includes("order"))).toBe(true);
    expect(eligible(pool, config({ mode: "ordering" }))).toHaveLength(12);
  });

  it("picks the round length without repeats and replays from the same seed", () => {
    const a = buildQueue(pool, config({ length: 20 }));
    expect(a).toHaveLength(20);
    expect(new Set(a.map((x) => x.q.id)).size).toBe(20);
    expect(buildQueue(pool, config({ length: 20 })).map((x) => x.q.id)).toEqual(a.map((x) => x.q.id));
    expect(buildQueue(pool, config({ length: 20, seed: "other" })).map((x) => x.q.id)).not.toEqual(a.map((x) => x.q.id)); // prettier-ignore
  });

  it("shuffles each question's options deterministically, keeping all four", () => {
    const [x] = buildQueue(pool, config());
    expect([...x.options].sort()).toEqual(["a", "b", "c", "d"]);
    expect(buildQueue(pool, config())[0].options).toEqual(x.options);
  });

  it("runs open-ended modes through the whole pool and plays an explicit id list as given", () => {
    expect(buildQueue(pool, config({ mode: "blitz", length: 10 }))).toHaveLength(40);
    const ids = [pool[0].id, pool[30].id];
    expect(
      buildQueue(pool, config({ ids, length: 10 }))
        .map((x) => x.q.id)
        .sort(),
    ).toEqual(ids.sort());
  });

  it("prefers questions the learner got wrong and not yet-mastered ones", () => {
    const now = 1_000;
    const mastered = { seen: 9, correct: 9, wrong: 0, box: 5 as const, nextDue: now + 1e9 };
    const stats = Object.fromEntries(pool.slice(0, 12).map((q) => [q.id, mastered]));
    let masteredPicked = 0;
    for (let i = 0; i < 40; i++) {
      const q = buildQueue(pool, config({ seed: `s${i}`, length: 10 }), stats, now);
      masteredPicked += q.filter((x) => stats[x.q.id]).length;
    }
    // 12 of 40 questions are mastered (weight 1 vs 3): well under their 30% share of the picks
    expect(masteredPicked / (40 * 10)).toBeLessThan(0.18);
  });
});
