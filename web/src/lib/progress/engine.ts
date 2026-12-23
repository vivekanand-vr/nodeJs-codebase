/**
 * The progress engine: a pure reducer from (state, event, time) to (new state, effects).
 * Everything that awards XP, moves a streak, completes a lesson or unlocks a badge happens
 * here, so it is unit-tested without React or storage. Effects drive the toasts and modals.
 */
import { ACHIEVEMENTS, achievementById } from "./achievements.ts";
import { dateKey, daysBetween, type DateKey } from "./dates.ts";
import { levelForXp, rankFor } from "./levels.ts";
import type { ChallengeProgress, LessonProgress, ProgressData, Streak } from "./schema.ts";

export type Difficulty = "easy" | "medium" | "hard" | "boss";

/** XP table (PLATFORM_PLAN.md §10.1). Challenge XP comes from each challenge's `xp`. */
export const XP = { read: 10, snippetFirstRun: 2, lessonComplete: 30, threeStarBonus: 20, miniCheck: 5 } as const;

/** What a lesson asks for, sent by the lesson page (the store keeps it in memory). */
export interface LessonReq {
  key: string;
  moduleId: string;
  /** at least one section runs in the browser → completing needs one run */
  hasRunnable: boolean;
  challenges: { id: string; difficulty: Difficulty }[];
  /** ids of the lesson's mini-check questions; all must be answered to complete it */
  miniCheck?: string[];
  /** every lesson key in the module, for the "Module master" badge */
  moduleLessons: string[];
}

/** Events that belong to a lesson (they carry its key). */
export type LessonEvent =
  | { type: "visit"; lessonKey: string }
  | { type: "read"; lessonKey: string }
  | { type: "snippet-run"; lessonKey: string; snippetId: string }
  | { type: "minicheck"; lessonKey: string; questionId: string; correct: boolean }
  | { type: "challenge-help"; lessonKey: string; challengeId: string; kind: "hint" | "solution" }
  | {
      type: "challenge-result";
      lessonKey: string;
      challengeId: string;
      difficulty: Difficulty;
      xp: number;
      passed: boolean;
    };

/** Guess the Output: one event per answer and one when a round ends (PLATFORM_PLAN.md §10.2). */
export type GuessEvent =
  | {
      type: "guess-answer";
      topic: string;
      correct: boolean;
      /** points already include the speed bonus and combo multiplier */
      points: number;
      /** the streak after this answer */
      combo: number;
      remainingMs: number;
    }
  | { type: "guess-finish"; bestKey: string; score: number; correct: number; total: number };

/** Quiz: one event per answer, one when a round ends, and one for a finished placement quiz. */
export type QuizEvent =
  | { type: "quiz-answer"; module: string; correct: boolean; points: number; combo: number }
  | { type: "quiz-finish"; bestKey: string; score: number; correct: number; total: number }
  | { type: "placement"; trackId: string; score: number; total: number };

export type ProgressEvent = LessonEvent | GuessEvent | QuizEvent;

export type Effect =
  | { type: "xp"; amount: number; reason: string }
  | { type: "level-up"; level: number; rank: string; rankChanged: boolean }
  | { type: "achievement"; id: string }
  | { type: "lesson-complete"; lessonKey: string; stars: number };

/* ── streaks ───────────────────────────────────────────────────────────────── */

/** Count activity on `today` toward the streak. Mutates `s`. */
export function touchStreak(s: Streak, today: DateKey): void {
  if (s.lastActiveDate === today) return;
  const gap = s.lastActiveDate ? daysBetween(s.lastActiveDate, today) : Infinity;
  if (gap < 0) return; // clock went backwards: leave the streak alone
  if (gap === 1) s.current += 1;
  else if (gap === 2 && s.freezes > 0) {
    s.freezes -= 1; // one missed day forgiven
    s.current += 1;
  } else s.current = 1;
  s.lastActiveDate = today;
  s.longest = Math.max(s.longest, s.current);
  if (s.current % 7 === 0) s.freezes = Math.min(2, s.freezes + 1);
}

/** The streak as it stands today (it may already be broken even though nothing was written). */
export function streakView(s: Streak, today: DateKey) {
  if (!s.lastActiveDate) return { days: 0, activeToday: false, atRisk: false, freezes: s.freezes };
  const gap = daysBetween(s.lastActiveDate, today);
  const alive = gap <= 1 || (gap === 2 && s.freezes > 0);
  return {
    days: alive ? s.current : 0,
    activeToday: gap <= 0,
    /** alive, but needs activity today to continue */
    atRisk: alive && gap >= 1,
    freezes: s.freezes,
  };
}

/* ── lessons ───────────────────────────────────────────────────────────────── */

export function requirements(lesson: LessonProgress | undefined, req: LessonReq) {
  const required = req.challenges.filter((c) => c.difficulty !== "hard");
  const passed = (id: string) => !!lesson?.challenges[id]?.passed;
  return {
    read: !!lesson?.read,
    // lessons completed before mini-checks existed keep counting as answered
    checked: lesson?.status === "completed" || (req.miniCheck ?? []).every((id) => lesson?.miniCheck[id] !== undefined),
    ran: !req.hasRunnable || (lesson?.snippetsRun.length ?? 0) > 0,
    requiredPassed: required.filter((c) => passed(c.id)).length,
    requiredTotal: required.length,
    allPassed: req.challenges.every((c) => passed(c.id)),
    noSolutions: req.challenges.every((c) => !lesson?.challenges[c.id]?.usedSolution),
  };
}

/** ⭐ complete · ⭐⭐ every challenge passed · ⭐⭐⭐ …without opening a solution (§9.3). */
export function starsFor(lesson: LessonProgress | undefined, req: LessonReq): 0 | 1 | 2 | 3 {
  const r = requirements(lesson, req);
  if (!r.read || !r.ran || !r.checked || r.requiredPassed < r.requiredTotal) return 0;
  if (!r.allPassed) return 1;
  return r.noSolutions ? 3 : 2;
}

/* ── reducer ───────────────────────────────────────────────────────────────── */

export function reduce(
  prev: ProgressData,
  event: ProgressEvent,
  { now = new Date(), req }: { now?: Date; req?: LessonReq } = {},
): { data: ProgressData; effects: Effect[] } {
  const data = structuredClone(prev);
  const effects: Effect[] = [];
  const today = dateKey(now);
  const iso = now.toISOString();
  const startLevel = levelForXp(data.profile.xp);

  const gain = (amount: number, reason: string) => {
    if (amount <= 0) return;
    data.profile.xp += amount;
    data.profile.activity[today] = (data.profile.activity[today] ?? 0) + amount;
    touchStreak(data.profile.streak, today);
    effects.push({ type: "xp", amount, reason });
  };
  const lessonOf = (key: string): LessonProgress =>
    (data.lessons[key] ??= {
      status: "in-progress",
      stars: 0,
      read: false,
      snippetsRun: [],
      challenges: {},
      miniCheck: {},
      firstVisited: iso,
      lastVisited: iso,
    });
  const challengeOf = (lesson: LessonProgress, id: string): ChallengeProgress =>
    (lesson.challenges[id] ??= { passed: false, attempts: 0, usedHint: false, usedSolution: false, firstTry: false });

  if (event.type === "guess-answer") {
    const g = data.guess;
    g.answered += 1;
    g.bestCombo = Math.max(g.bestCombo, event.combo);
    if (event.correct) {
      g.correct += 1;
      g.topicCorrect[event.topic] = (g.topicCorrect[event.topic] ?? 0) + 1;
      if (event.remainingMs < 3000) g.closeCalls += 1;
      gain(Math.round(event.points / 10), "Guess the Output");
    }
  } else if (event.type === "guess-finish") {
    const g = data.guess;
    g.sessions += 1;
    if (event.total >= 5 && event.correct === event.total) g.perfectSessions += 1;
    // an empty key (a "retry missed" round) never sets a personal best
    if (event.bestKey && event.score > (g.bests[event.bestKey] ?? 0)) g.bests[event.bestKey] = event.score;
  } else if (event.type === "quiz-answer") {
    const z = data.quiz;
    z.answered += 1;
    z.bestCombo = Math.max(z.bestCombo, event.combo);
    if (event.module) z.moduleAnswered[event.module] = (z.moduleAnswered[event.module] ?? 0) + 1;
    if (event.correct) {
      z.correct += 1;
      if (event.module) z.moduleCorrect[event.module] = (z.moduleCorrect[event.module] ?? 0) + 1;
      gain(Math.round(event.points / 10), "Quiz");
    }
  } else if (event.type === "quiz-finish") {
    const z = data.quiz;
    z.sessions += 1;
    if (event.total >= 10 && event.correct === event.total) z.perfectSessions += 1;
    if (event.bestKey && event.score > (z.bests[event.bestKey] ?? 0)) z.bests[event.bestKey] = event.score;
  } else if (event.type === "placement") {
    // a pass is never taken away by a later, worse attempt
    if (!data.placements[event.trackId]?.passed) {
      const passed = event.total > 0 && event.score / event.total >= 0.8;
      data.placements[event.trackId] = { score: event.score, total: event.total, passed, takenAt: iso };
    }
  } else {
    const lesson = lessonOf(event.lessonKey);
    switch (event.type) {
      case "visit":
        lesson.lastVisited = iso;
        data.profile.lastLesson = event.lessonKey;
        break;
      case "read":
        if (!lesson.read) {
          lesson.read = true;
          gain(XP.read, "Lesson read");
        }
        break;
      case "snippet-run":
        if (!lesson.snippetsRun.includes(event.snippetId)) {
          lesson.snippetsRun.push(event.snippetId);
          gain(XP.snippetFirstRun, "New snippet run");
        }
        break;
      case "minicheck":
        if (lesson.miniCheck[event.questionId] === undefined) {
          lesson.miniCheck[event.questionId] = event.correct;
          if (event.correct) gain(XP.miniCheck, "Mini-check");
        }
        break;
      case "challenge-help": {
        const c = challengeOf(lesson, event.challengeId);
        if (!c.passed) c[event.kind === "hint" ? "usedHint" : "usedSolution"] = true;
        break;
      }
      case "challenge-result": {
        const c = challengeOf(lesson, event.challengeId);
        c.difficulty = event.difficulty;
        if (c.passed) break; // re-runs after passing change nothing
        if (!event.passed) {
          c.attempts += 1;
          break;
        }
        c.passed = true;
        c.passedAt = iso;
        c.firstTry = c.attempts === 0 && !c.usedSolution;
        // the solution is free to look at, but then the challenge gives no XP (§7.4)
        gain(c.usedSolution ? 0 : event.xp, "Challenge passed");
        break;
      }
    }

    // completion and stars, when we know what this lesson asks for
    if (req && req.key === event.lessonKey) {
      const stars = starsFor(lesson, req);
      if (stars > 0) {
        const before = lesson.stars;
        if (lesson.status !== "completed") {
          lesson.status = "completed";
          lesson.completedAt = iso;
          gain(XP.lessonComplete, "Lesson complete");
        }
        if (stars > before) {
          lesson.stars = stars;
          if (stars === 3) gain(XP.threeStarBonus, "3-star bonus");
          effects.push({ type: "lesson-complete", lessonKey: event.lessonKey, stars });
        }
      }
    }
  }

  // badges (a bonus can unlock another, e.g. a level badge — loop until stable)
  for (let round = 0; round < 3; round++) {
    let unlocked = false;
    for (const a of ACHIEVEMENTS) {
      if (data.profile.achievements[a.id] || !a.test({ data, now, req })) continue;
      data.profile.achievements[a.id] = iso;
      effects.push({ type: "achievement", id: a.id });
      if (a.xp) gain(a.xp, `${achievementById[a.id].title} badge`);
      unlocked = true;
    }
    if (!unlocked) break;
  }

  const endLevel = levelForXp(data.profile.xp);
  if (endLevel > startLevel) {
    effects.push({
      type: "level-up",
      level: endLevel,
      rank: rankFor(endLevel),
      rankChanged: rankFor(endLevel) !== rankFor(startLevel),
    });
  }
  return { data, effects };
}
