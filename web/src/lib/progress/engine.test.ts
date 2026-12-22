import { describe, expect, it } from "vitest";
import { reduce, starsFor, streakView, touchStreak, XP, type LessonReq, type ProgressEvent } from "./engine";
import { emptyProgress, type ProgressData, type Streak } from "./schema";

const DAY = (d: number, h = 12) => new Date(2026, 5, d, h);
const req = (over: Partial<LessonReq> = {}): LessonReq => ({
  key: "m/a",
  moduleId: "m",
  hasRunnable: true,
  challenges: [
    { id: "e", difficulty: "easy" },
    { id: "h", difficulty: "hard" },
  ],
  moduleLessons: ["m/a", "m/b"],
  ...over,
});

/** Apply events in order on day `d`, collecting effects. */
function play(events: ProgressEvent[], { data = emptyProgress(), r = req() as LessonReq | null, now = DAY(1) } = {}) {
  const effects = [];
  for (const e of events) {
    const out = reduce(data, e, { now, req: r ?? undefined });
    data = out.data;
    effects.push(...out.effects);
  }
  return { data, effects };
}

const pass = (id: string, xp = 20, difficulty: "easy" | "hard" = "easy"): ProgressEvent => ({
  type: "challenge-result",
  lessonKey: "m/a",
  challengeId: id,
  difficulty,
  xp,
  passed: true,
});
const fail = (id: string): ProgressEvent => ({ ...(pass(id) as object), passed: false }) as ProgressEvent;

describe("reduce", () => {
  it("does not mutate its input", () => {
    const data = emptyProgress();
    const frozen = JSON.stringify(data);
    reduce(data, { type: "read", lessonKey: "m/a" });
    expect(JSON.stringify(data)).toBe(frozen);
  });

  it("a visit starts the lesson and remembers it, without XP", () => {
    const { data, effects } = play([{ type: "visit", lessonKey: "m/a" }]);
    expect(data.lessons["m/a"].status).toBe("in-progress");
    expect(data.profile.lastLesson).toBe("m/a");
    expect(data.profile.xp).toBe(0);
    expect(effects).toEqual([]);
  });

  it("awards read and first-run XP once", () => {
    const { data } = play([
      { type: "read", lessonKey: "m/a" },
      { type: "read", lessonKey: "m/a" },
      { type: "snippet-run", lessonKey: "m/a", snippetId: "1" },
      { type: "snippet-run", lessonKey: "m/a", snippetId: "1" },
      { type: "snippet-run", lessonKey: "m/a", snippetId: "2" },
    ]);
    expect(data.profile.xp).toBe(XP.read + 2 * XP.snippetFirstRun);
    expect(data.lessons["m/a"].snippetsRun).toEqual(["1", "2"]);
    expect(data.profile.activity["2026-06-01"]).toBe(data.profile.xp);
  });

  it("counts failed attempts, then passes once with the challenge's XP", () => {
    const { data } = play([fail("e"), fail("e"), pass("e"), pass("e")]);
    const c = data.lessons["m/a"].challenges.e;
    expect(c).toMatchObject({ passed: true, attempts: 2, firstTry: false, difficulty: "easy" });
    expect(data.profile.xp).toBe(20);
  });

  it("gives no challenge XP after the solution was opened", () => {
    const { data } = play([
      { type: "challenge-help", lessonKey: "m/a", challengeId: "e", kind: "solution" },
      pass("e"),
    ]);
    expect(data.lessons["m/a"].challenges.e).toMatchObject({ passed: true, usedSolution: true, firstTry: false });
    expect(data.profile.xp).toBe(0);
  });

  it("completes a lesson when read + ran + required (non-hard) challenges passed", () => {
    const { data, effects } = play([{ type: "read", lessonKey: "m/a" }, pass("e")]);
    expect(data.lessons["m/a"].status).toBe("in-progress"); // no snippet run yet
    const done = play([{ type: "snippet-run", lessonKey: "m/a", snippetId: "1" }], { data });
    expect(done.data.lessons["m/a"]).toMatchObject({ status: "completed", stars: 1 });
    expect(done.effects).toContainEqual({ type: "lesson-complete", lessonKey: "m/a", stars: 1 });
    expect(effects.some((e) => e.type === "lesson-complete")).toBe(false);
  });

  it("upgrades stars: all challenges → ⭐⭐⭐ with the bonus, once", () => {
    const { data } = play([
      { type: "read", lessonKey: "m/a" },
      { type: "snippet-run", lessonKey: "m/a", snippetId: "1" },
      pass("e"),
      pass("h", 50, "hard"),
    ]);
    expect(data.lessons["m/a"].stars).toBe(3);
    expect(data.profile.xp).toBe(XP.read + XP.snippetFirstRun + 20 + XP.lessonComplete + 50 + XP.threeStarBonus);
  });

  it("caps at ⭐⭐ when a solution was used", () => {
    const { data } = play([
      { type: "read", lessonKey: "m/a" },
      { type: "snippet-run", lessonKey: "m/a", snippetId: "1" },
      pass("e"),
      { type: "challenge-help", lessonKey: "m/a", challengeId: "h", kind: "solution" },
      pass("h", 50, "hard"),
    ]);
    expect(data.lessons["m/a"].stars).toBe(2);
  });

  it("re-checks completion on visit (challenge passed while away)", () => {
    const away = play([{ type: "read", lessonKey: "m/a" }, { type: "snippet-run", lessonKey: "m/a", snippetId: "1" }, pass("e")], { r: null }); // prettier-ignore
    expect(away.data.lessons["m/a"].status).toBe("in-progress");
    const back = play([{ type: "visit", lessonKey: "m/a" }], { data: away.data });
    expect(back.data.lessons["m/a"].status).toBe("completed");
  });

  it("a lesson with nothing runnable and no challenges completes on reading", () => {
    const { data } = play([{ type: "read", lessonKey: "m/a" }], { r: req({ hasRunnable: false, challenges: [] }) });
    expect(data.lessons["m/a"]).toMatchObject({ status: "completed", stars: 3 });
  });

  it("unlocks badges once and reports level-ups", () => {
    const { data, effects } = play([{ type: "snippet-run", lessonKey: "m/a", snippetId: "1" }, pass("e", 120)]);
    expect(Object.keys(data.profile.achievements).sort()).toEqual(
      ["first-challenge", "first-run", "first-try", "goal-met"].sort(),
    );
    expect(effects.filter((e) => e.type === "achievement")).toHaveLength(4);
    expect(effects).toContainEqual({ type: "level-up", level: 2, rank: "Script Kiddie", rankChanged: false });
    const again = play([{ type: "snippet-run", lessonKey: "m/a", snippetId: "2" }], { data });
    expect(again.effects.filter((e) => e.type === "achievement")).toEqual([]);
  });

  it("Module master needs every lesson in the module", () => {
    const r = req({ hasRunnable: false, challenges: [] });
    const one = play([{ type: "read", lessonKey: "m/a" }], { r });
    expect(one.data.profile.achievements["module-complete"]).toBeUndefined();
    const two = play([{ type: "read", lessonKey: "m/b" }], { data: one.data, r: { ...r, key: "m/b" } });
    expect(two.data.profile.achievements["module-complete"]).toBeDefined();
  });

  it("night owl: XP between midnight and 5 am", () => {
    const { data } = play([{ type: "read", lessonKey: "m/a" }], { now: DAY(3, 2), r: req() });
    expect(data.profile.achievements["night-owl"]).toBeDefined();
  });
});

describe("streaks", () => {
  const s = (over: Partial<Streak> = {}): Streak => ({ current: 0, longest: 0, lastActiveDate: null, freezes: 0, ...over }); // prettier-ignore

  it("starts, continues, and resets", () => {
    const st = s();
    touchStreak(st, "2026-06-01");
    touchStreak(st, "2026-06-01");
    touchStreak(st, "2026-06-02");
    expect(st).toMatchObject({ current: 2, longest: 2 });
    touchStreak(st, "2026-06-05");
    expect(st).toMatchObject({ current: 1, longest: 2 });
  });

  it("earns a freeze every 7 days (max 2) and spends it on one missed day", () => {
    const st = s();
    for (let d = 1; d <= 7; d++) touchStreak(st, `2026-06-0${d}`);
    expect(st.freezes).toBe(1);
    touchStreak(st, "2026-06-09"); // skipped the 8th
    expect(st).toMatchObject({ current: 8, freezes: 0 });
    touchStreak(st, "2026-06-11");
    expect(st.current).toBe(1);
  });

  it("ignores a clock that went backwards", () => {
    const st = s({ current: 4, longest: 4, lastActiveDate: "2026-06-10" });
    touchStreak(st, "2026-06-08");
    expect(st).toMatchObject({ current: 4, lastActiveDate: "2026-06-10" });
  });

  it("views a streak as broken once a day is missed without a freeze", () => {
    const st = s({ current: 5, longest: 5, lastActiveDate: "2026-06-10" });
    expect(streakView(st, "2026-06-10")).toMatchObject({ days: 5, activeToday: true, atRisk: false });
    expect(streakView(st, "2026-06-11")).toMatchObject({ days: 5, activeToday: false, atRisk: true });
    expect(streakView(st, "2026-06-12").days).toBe(0);
    expect(streakView({ ...st, freezes: 1 }, "2026-06-12")).toMatchObject({ days: 5, atRisk: true });
  });

  it("XP on consecutive days builds the streak and the 7-day badge grants its bonus", () => {
    let data: ProgressData = emptyProgress();
    for (let d = 1; d <= 7; d++)
      data = reduce(data, { type: "snippet-run", lessonKey: "m/a", snippetId: String(d) }, { now: DAY(d) }).data;
    expect(data.profile.streak).toMatchObject({ current: 7, longest: 7, freezes: 1 });
    expect(data.profile.achievements["streak-7"]).toBeDefined();
    expect(data.profile.xp).toBe(7 * XP.snippetFirstRun + 100);
  });
});

describe("starsFor", () => {
  it("is 0 until the requirements are met", () => {
    expect(starsFor(undefined, req())).toBe(0);
  });
});

describe("Guess the Output events", () => {
  const answer = (over: Partial<Extract<ProgressEvent, { type: "guess-answer" }>> = {}): ProgressEvent => ({
    type: "guess-answer",
    topic: "coercion",
    correct: true,
    points: 150,
    combo: 1,
    remainingMs: 10_000,
    ...over,
  });
  const finish = (over: Partial<Extract<ProgressEvent, { type: "guess-finish" }>> = {}): ProgressEvent => ({
    type: "guess-finish",
    bestKey: "classic:all:mixed:10",
    score: 800,
    correct: 6,
    total: 10,
    ...over,
  });

  it("awards points / 10 XP for a correct answer, counts the topic, and starts a streak", () => {
    const { data, effects } = play([answer()], { r: null });
    expect(data.profile.xp).toBe(15 + 0); // no badge bonus XP for "First guess"
    expect(data.guess).toMatchObject({ answered: 1, correct: 1, bestCombo: 1, closeCalls: 0, topicCorrect: { coercion: 1 } }); // prettier-ignore
    expect(data.profile.streak.current).toBe(1);
    expect(effects).toContainEqual({ type: "xp", amount: 15, reason: "Guess the Output" });
    expect(effects).toContainEqual({ type: "achievement", id: "guess-first" });
  });

  it("gives nothing for a wrong answer except the tally", () => {
    const { data } = play([answer({ correct: false, points: 0, combo: 0 })], { r: null });
    expect(data.profile.xp).toBe(0);
    expect(data.profile.streak.current).toBe(0);
    expect(data.guess).toMatchObject({ answered: 1, correct: 0, topicCorrect: {} });
  });

  it("counts close calls and the best combo, and unlocks Ice cold and On fire", () => {
    const events = [answer({ remainingMs: 2_999, combo: 1 }), answer({ combo: 10 }), answer({ combo: 2 })];
    const { data } = play(events, { r: null });
    expect(data.guess).toMatchObject({ closeCalls: 1, bestCombo: 10 });
    expect(Object.keys(data.profile.achievements)).toEqual(expect.arrayContaining(["ice-cold", "combo-10"]));
  });

  it("records sessions, keeps the best score per key and flags perfect rounds of 5+", () => {
    let { data } = play([finish()], { r: null });
    ({ data } = play([finish({ score: 500 })], { data, r: null }));
    expect(data.guess).toMatchObject({ sessions: 2, perfectSessions: 0, bests: { "classic:all:mixed:10": 800 } });
    const perfect = play([finish({ correct: 5, total: 5, score: 900 })], { data, r: null });
    expect(perfect.data.guess).toMatchObject({ perfectSessions: 1, bests: { "classic:all:mixed:10": 900 } });
    expect(perfect.effects).toContainEqual({ type: "achievement", id: "perfect-round" });
    const small = play([finish({ correct: 3, total: 3 })], { r: null });
    expect(small.data.guess.perfectSessions).toBe(0);
  });

  it("unlocks the topic badges at their thresholds", () => {
    const events = Array.from({ length: 50 }, () => answer({ topic: "event-loop", points: 0 }));
    const { data } = play(events, { r: null });
    expect(data.profile.achievements["loop-master"]).toBeTruthy();
    expect(data.profile.achievements["tdz-survivor"]).toBeUndefined();
  });

  it("does not disturb lesson progress", () => {
    const { data } = play([answer()], { r: null });
    expect(data.lessons).toEqual({});
  });
});

describe("quiz events", () => {
  const run = (events: Parameters<typeof reduce>[1][], req?: Parameters<typeof reduce>[2]) =>
    events.reduce((data, e) => reduce(data, e, req).data, emptyProgress());

  it("counts answers per module, gives points / 10 XP and keeps the best score", () => {
    const data = run([
      { type: "quiz-answer", module: "promises", correct: true, points: 200, combo: 1 },
      { type: "quiz-answer", module: "promises", correct: false, points: 0, combo: 0 },
      { type: "quiz-finish", bestKey: "k", score: 200, correct: 1, total: 2 },
    ]);
    expect(data.quiz).toMatchObject({ answered: 2, correct: 1, sessions: 1, bests: { k: 200 } });
    expect(data.quiz.moduleAnswered.promises).toBe(2);
    expect(data.profile.xp).toBe(20);
  });

  it("passes a placement at 80% and never takes the pass away", () => {
    const data = run([
      { type: "placement", trackId: "typescript", score: 8, total: 10 },
      { type: "placement", trackId: "typescript", score: 1, total: 10 },
    ]);
    expect(data.placements.typescript).toMatchObject({ score: 8, passed: true });
  });

  it("needs the mini-check to complete a lesson, and pays for each question once", () => {
    const req = { key: "m/a", moduleId: "m", hasRunnable: false, challenges: [], moduleLessons: ["m/a"], miniCheck: ["q1", "q2"] }; // prettier-ignore
    const answer = (questionId: string, correct: boolean) => ({ type: "minicheck" as const, lessonKey: "m/a", questionId, correct }); // prettier-ignore
    let data = run([{ type: "read", lessonKey: "m/a" }, answer("q1", true)], { req });
    expect(data.lessons["m/a"].status).toBe("in-progress");
    data = reduce(data, answer("q2", false), { req }).data;
    expect(data.lessons["m/a"].status).toBe("completed");
    const xp = data.profile.xp;
    expect(reduce(data, answer("q2", true), { req }).data.profile.xp).toBe(xp);
  });
});
