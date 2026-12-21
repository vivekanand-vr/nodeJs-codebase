import { describe, expect, it } from "vitest";
import type { PlayQuestion, SessionConfig } from "./select";
import { answer, bestKey, deadlineMs, quit, startSession, totalXp } from "./session";
import type { GuessQuestion } from "./types";

const question = (i: number, difficulty: 1 | 2 | 3 = 1): PlayQuestion => {
  const q: GuessQuestion = {
    id: `go-coercion-${String(i).padStart(3, "0")}`, topic: "coercion", difficulty, language: "js", code: "",
    answer: "right", options: ["right", "w1", "w2", "w3"], explanation: "x", tags: [] }; // prettier-ignore
  return { q, options: q.options };
};
const config = (mode: SessionConfig["mode"]): SessionConfig => ({ mode, topics: [], difficulty: "mixed", length: 10, seed: "s" }); // prettier-ignore
const queue = (n: number) => Array.from({ length: n }, (_, i) => question(i + 1));

describe("a classic round", () => {
  it("scores answers with speed and combo, and ends after the last question", () => {
    let s = startSession(config("classic"), queue(3));
    // answering at the 30 s limit leaves no time, so no speed bonus
    ({ state: s } = answer(s, "right", 30_000)); // 100, combo 1
    ({ state: s } = answer(s, "right", 30_000)); // 100, combo 2
    const last = answer(s, "right", 30_000); // 100 × 1.5, combo 3
    expect(last.record).toMatchObject({ correct: true, points: 150, combo: 3, xp: 15 });
    expect(last.state).toMatchObject({ score: 350, correct: 3, bestCombo: 3, endReason: "completed" });
    expect(totalXp(last.state)).toBe(10 + 10 + 15);
  });

  it("gives the speed bonus for the time left", () => {
    const s = startSession(config("classic"), queue(1));
    expect(answer(s, "right", 15_000).record.points).toBe(125); // 100 + 50 × 15/30
  });

  it("scores a wrong answer or a timeout as zero and resets the combo", () => {
    let s = startSession(config("classic"), queue(4));
    ({ state: s } = answer(s, "right", 0));
    const wrong = answer(s, "w1", 1000);
    expect(wrong.record).toMatchObject({ correct: false, points: 0, combo: 0, chosen: "w1" });
    expect(wrong.state.bestCombo).toBe(1);
    const late = answer(wrong.state, "right", 31_000); // past the 30 s limit
    expect(late.record).toMatchObject({ correct: false, chosen: null, remainingMs: 0 });
    const none = answer(late.state, null, 5000);
    expect(none.record.chosen).toBeNull();
  });

  it("refuses answers once the round is over and can be quit early", () => {
    let s = startSession(config("classic"), queue(1));
    ({ state: s } = answer(s, "right", 0));
    expect(() => answer(s, "right", 0)).toThrow();
    const q = startSession(config("classic"), queue(2));
    expect(quit(q).endReason).toBe("quit");
    expect(quit(s).endReason).toBe("completed");
    expect(startSession(config("classic"), []).endReason).toBe("completed");
  });
});

describe("survival", () => {
  it("ends when the third life is lost", () => {
    let s = startSession(config("survival"), queue(10));
    expect(s.lives).toBe(3);
    for (let i = 0; i < 2; i++) ({ state: s } = answer(s, "w1", 0));
    expect(s).toMatchObject({ lives: 1, endReason: null });
    ({ state: s } = answer(s, null, 0));
    expect(s).toMatchObject({ lives: 0, endReason: "lives" });
  });

  it("shrinks the timer after 5 correct answers", () => {
    let s = startSession(config("survival"), queue(10));
    expect(deadlineMs(s)).toBe(30_000);
    for (let i = 0; i < 5; i++) ({ state: s } = answer(s, "right", 0));
    expect(deadlineMs(s)).toBe(27_000);
  });
});

describe("blitz", () => {
  it("runs on a shared 90 s clock with +3 s per correct answer", () => {
    let s = startSession(config("blitz"), queue(10));
    expect(deadlineMs(s)).toBe(90_000);
    ({ state: s } = answer(s, "right", 10_000));
    expect(s.clockMs).toBe(83_000);
    ({ state: s } = answer(s, "w1", 20_000));
    expect(s.clockMs).toBe(63_000);
    expect(deadlineMs(s)).toBe(63_000);
  });

  it("ends when the clock runs out, even mid-question", () => {
    let s = startSession(config("blitz"), queue(10));
    ({ state: s } = answer(s, "right", 85_000)); // 90 − 85 + 3 = 8 s left
    expect(s.endReason).toBeNull();
    const out = answer(s, "right", 9_000); // the answer came after the clock ended
    expect(out.record.correct).toBe(false);
    expect(out.state).toMatchObject({ clockMs: 0, endReason: "time" });
  });
});

describe("personal best keys", () => {
  it("groups by mode, topics, difficulty and (for fixed rounds) length", () => {
    const c = (patch: Partial<SessionConfig>) => ({ ...config("classic"), ...patch });
    expect(bestKey(c({}))).toBe("classic:all:mixed:10");
    expect(bestKey(c({ topics: ["this", "arrays"], difficulty: 2, length: 20 }))).toBe("classic:arrays+this:2:20");
    expect(bestKey(c({ mode: "blitz" }))).toBe("blitz:all:mixed");
  });
});
