// @vitest-environment node
import { describe, expect, it } from "vitest";
import { quizLoaders } from "../../../content/questions/quiz";
import course from "../../../content/generated/course.json";
import { emptyProgress } from "@/lib/progress/schema";
import { updateStat } from "@/lib/guess/srs";
import { parseQuizConfig, quizQuery } from "./config";
import { isCorrect, isComplete } from "./grade";
import { reviewDeck } from "./review";
import { arrange, buildQueue, eligible, type QuizConfig } from "./select";
import { answerQuiz, limitMs, quizBestKey, startQuiz } from "./session";
import type { QuizQuestion } from "./types";
import { isUnlocked } from "./unlock";
import { validateQuiz } from "./validate";

const all = (await Promise.all(quizLoaders.map((l) => l()))).flat();
const lessonKeys = course.tracks.flatMap((t) => t.modules.flatMap((m) => m.lessons.map((l) => l.key)));

const q = (over: Partial<QuizQuestion> = {}): QuizQuestion => ({
  id: "qz-t-001",
  lesson: "m/a",
  difficulty: 1,
  kind: "single",
  prompt: "?",
  language: "js",
  options: ["a", "b", "c"],
  answer: [0],
  explanation: "because",
  ...over,
});
const config: QuizConfig = { mode: "classic", modules: [], difficulty: "mixed", length: 10, timer: 30, seed: "s" };

describe("banks", () => {
  it("are structurally valid, with at least 400 questions and 3 per lesson", () => {
    expect(validateQuiz(all, lessonKeys)).toEqual([]);
    for (const key of lessonKeys) expect(all.filter((x) => x.lesson === key).length).toBeGreaterThanOrEqual(3);
  });
});

describe("grading", () => {
  it("treats multi-select as a set and match pairs in order", () => {
    const multi = q({ kind: "multi", answer: [0, 1] });
    expect(isCorrect(multi, [1, 0])).toBe(true);
    expect(isCorrect(multi, [1, 1])).toBe(false);
    expect(isCorrect(multi, [0])).toBe(false);
    const match = q({ kind: "match", left: ["x", "y", "z"], answer: [0, 1, 2] });
    expect(isCorrect(match, [0, 1, 2])).toBe(true);
    expect(isCorrect(match, [1, 0, 2])).toBe(false);
    expect(isComplete(match, [0, -1, 2])).toBe(false);
    expect(isCorrect(q(), null)).toBe(false);
  });
});

describe("selection", () => {
  it("filters by scope, never repeats and is replayable from the seed", () => {
    const c = { ...config, modules: ["promises"], length: 50 };
    const queue = buildQueue(all, c);
    expect(queue.every((i) => i.q.lesson.startsWith("promises/"))).toBe(true);
    expect(new Set(queue.map((i) => i.q.id)).size).toBe(queue.length);
    expect(queue).toEqual(buildQueue(all, c));
    expect(queue.length).toBe(eligible(all, c).length);
  });
  it("keeps True before False and shuffles the rest", () => {
    expect(arrange(q({ kind: "boolean", options: ["True", "False"] }), "s").order).toEqual([0, 1]);
    expect([...arrange(q(), "s").order].sort()).toEqual([0, 1, 2]);
  });
});

describe("a round", () => {
  const queue = [0, 1, 2, 3].map((n) => arrange(q({ id: `qz-t-00${n}` }), "s"));

  it("scores with a speed bonus and ends survival after three misses", () => {
    let s = startQuiz({ ...config, mode: "survival" }, queue);
    const first = answerQuiz(s, [0], 0);
    expect(first.record).toMatchObject({ correct: true, points: 150, xp: 15 });
    s = first.state;
    for (let i = 0; i < 3; i++) s = answerQuiz(s, [1], 10).state;
    expect(s).toMatchObject({ lives: 0, endReason: "lives", correct: 1 });
  });
  it("counts a late answer as timed out, and has no limit when the timer is off", () => {
    const s = startQuiz(config, queue);
    expect(answerQuiz(s, [0], 31_000).record).toMatchObject({ correct: false, response: null });
    const off = startQuiz({ ...config, timer: 0 }, queue);
    expect(limitMs(off.config, queue[0])).toBe(0);
    expect(answerQuiz(off, [0], 999_999).record).toMatchObject({ correct: true, points: 100 });
  });
  it("sets no personal best for replays or placement", () => {
    expect(quizBestKey(config)).toBe("classic:all:mixed:10:30");
    expect(quizBestKey({ ...config, ids: ["qz-t-001"] })).toBe("");
    expect(quizBestKey({ ...config, placement: "typescript" })).toBe("");
  });
});

describe("URL config", () => {
  it("round-trips and ignores junk", () => {
    const c: QuizConfig = { ...config, mode: "exam", modules: ["coercion"], difficulty: 2, length: 20, timer: 0 };
    expect(parseQuizConfig(new URLSearchParams(quizQuery(c)), "x")).toEqual(c);
    const junk = new URLSearchParams("mode=nope&n=7&t=1&ids=<script>&modules=A%20B");
    expect(parseQuizConfig(junk, "x")).toEqual({ ...config, seed: "x" });
  });
  it("fixes the settings of a placement quiz", () => {
    const c = parseQuizConfig(new URLSearchParams("placement=typescript&mode=survival&n=50"), "x");
    expect(c).toMatchObject({ mode: "exam", length: 10, timer: 0, placement: "typescript" });
  });
});

describe("review deck and soft locks", () => {
  it("holds missed questions until they reach box 5", () => {
    let stat = updateStat(undefined, false, 0);
    expect(reviewDeck({ a: stat, b: updateStat(undefined, true, 0) }, 1).due).toEqual(["a"]);
    for (let i = 0; i < 4; i++) stat = updateStat(stat, true, 0);
    expect(reviewDeck({ a: stat }).all).toEqual([]);
  });
  it("unlocks a track by finishing the one before it or by placement", () => {
    const tracks = [
      { id: "a", prereqs: [], lessonKeys: ["m/1"] },
      { id: "b", prereqs: ["a"], lessonKeys: ["m/2"] },
    ];
    const data = emptyProgress();
    expect(isUnlocked(tracks[1], tracks, data)).toBe(false);
    data.placements.b = { score: 9, total: 10, passed: true, takenAt: "2026-01-01" };
    expect(isUnlocked(tracks[1], tracks, data)).toBe(true);
  });
});
