/**
 * Badges (PLATFORM_PLAN.md §10.5). Each `test` reads the whole progress state, so a badge
 * can't be missed because of the order things happened in, and importing a backup simply
 * re-checks them all. Guess the Output badges arrived with Phase 4; Quiz badges with Phase 5.
 */
import type { IconName } from "../icons.ts";
import { dateKey } from "./dates.ts";
import { levelForXp } from "./levels.ts";
import type { LessonReq } from "./engine.ts";
import type { ProgressData } from "./schema.ts";

/** one per module of Tracks 1–3 with new lessons (challenges.test.ts keeps this in step) */
export const BOSS_COUNT = 16;

export interface AchievementContext {
  data: ProgressData;
  now: Date;
  /** the lesson the event happened in, when known */
  req?: LessonReq;
}

export interface Achievement {
  id: string;
  /** a lucide icon name (rendered by components/ui/Icon) */
  icon: IconName;
  title: string;
  description: string;
  /** bonus XP granted on unlock */
  xp?: number;
  test(ctx: AchievementContext): boolean;
}

export function stats(data: ProgressData) {
  // boss challenges are stored like lessons (`<module>/boss`) but are not lessons
  const lessons = Object.values(data.lessons);
  const started = Object.keys(data.lessons).filter((k) => !k.endsWith("/boss")).length;
  const challenges = lessons.flatMap((l) => Object.values(l.challenges));
  const passed = challenges.filter((c) => c.passed);
  const completed = lessons.filter((l) => l.status === "completed");
  return {
    lessonsStarted: started,
    bosses: passed.filter((c) => c.difficulty === "boss").length,
    lessonsCompleted: completed.length,
    stars: completed.reduce((n, l) => n + l.stars, 0),
    threeStar: completed.filter((l) => l.stars === 3).length,
    snippetsRun: lessons.reduce((n, l) => n + l.snippetsRun.length, 0),
    challengesPassed: passed.length,
    challengesNoHelp: passed.filter((c) => !c.usedHint && !c.usedSolution).length,
    firstTry: passed.filter((c) => c.firstTry).length,
    guessCorrect: data.guess.correct,
    guessBestCombo: data.guess.bestCombo,
    guessCloseCalls: data.guess.closeCalls,
    guessPerfect: data.guess.perfectSessions,
    loopCorrect: data.guess.topicCorrect["event-loop"] ?? 0,
    hoistingCorrect: data.guess.topicCorrect["hoisting"] ?? 0,
    quizCorrect: data.quiz.correct,
    quizPerfect: data.quiz.perfectSessions,
    placements: Object.values(data.placements).filter((p) => p.passed).length,
  };
}

type Stats = ReturnType<typeof stats>;
const count =
  (pick: (s: Stats) => number, n: number) =>
  ({ data }: AchievementContext) =>
    pick(stats(data)) >= n;
const streak = (n: number) => (c: AchievementContext) => c.data.profile.streak.longest >= n;
const level = (n: number) => (c: AchievementContext) => levelForXp(c.data.profile.xp) >= n;

export const ACHIEVEMENTS: Achievement[] = [
  { id: "first-run", icon: "Rocket", title: "Hello, console", description: "Run your first snippet.", test: count((s) => s.snippetsRun, 1) }, // prettier-ignore
  { id: "snippets-25", icon: "FlaskConical", title: "Lab rat", description: "Run 25 different snippets.", test: count((s) => s.snippetsRun, 25) }, // prettier-ignore
  { id: "snippets-100", icon: "FlaskRound", title: "Mad scientist", description: "Run 100 different snippets.", test: count((s) => s.snippetsRun, 100) }, // prettier-ignore
  { id: "first-lesson", icon: "GraduationCap", title: "First steps", description: "Complete a lesson.", test: count((s) => s.lessonsCompleted, 1) }, // prettier-ignore
  { id: "lessons-10", icon: "BookOpen", title: "Bookworm", description: "Complete 10 lessons.", test: count((s) => s.lessonsCompleted, 10) }, // prettier-ignore
  { id: "lessons-50", icon: "Landmark", title: "Scholar", description: "Complete 50 lessons.", test: count((s) => s.lessonsCompleted, 50) }, // prettier-ignore
  { id: "stars-10", icon: "Star", title: "Star collector", description: "Earn 3 stars on 10 lessons.", test: count((s) => s.threeStar, 10) }, // prettier-ignore
  {
    id: "module-complete",
    icon: "Puzzle",
    title: "Module master",
    description: "Complete every lesson in a module.",
    test: ({ data, req }) =>
      !!req && req.moduleLessons.length > 0 && req.moduleLessons.every((k) => data.lessons[k]?.status === "completed"),
  },
  { id: "first-challenge", icon: "CircleCheck", title: "Problem solver", description: "Pass your first challenge.", test: count((s) => s.challengesPassed, 1) }, // prettier-ignore
  { id: "first-try", icon: "Target", title: "Flawless", description: "Pass a challenge on the first run.", test: count((s) => s.firstTry, 1) }, // prettier-ignore
  {
    id: "hard-challenge",
    icon: "Dumbbell",
    title: "Hard mode",
    description: "Pass a hard challenge.",
    test: ({ data }) =>
      Object.values(data.lessons).some((l) =>
        Object.values(l.challenges).some((c) => c.passed && c.difficulty === "hard"),
      ),
  },
  { id: "challenges-10", icon: "Wrench", title: "Ten down", description: "Pass 10 challenges.", test: count((s) => s.challengesPassed, 10) }, // prettier-ignore
  { id: "no-hints-25", icon: "Brain", title: "No hints", description: "Pass 25 challenges without hints or solutions.", test: count((s) => s.challengesNoHelp, 25) }, // prettier-ignore
  { id: "guess-first", icon: "Sparkles", title: "First guess", description: "Answer a Guess the Output question correctly.", test: count((s) => s.guessCorrect, 1) }, // prettier-ignore
  { id: "guess-100", icon: "WandSparkles", title: "Mind reader", description: "Answer 100 Guess the Output questions correctly.", test: count((s) => s.guessCorrect, 100) }, // prettier-ignore
  { id: "combo-10", icon: "Zap", title: "On fire", description: "Get 10 correct answers in a row.", test: count((s) => s.guessBestCombo, 10) }, // prettier-ignore
  { id: "ice-cold", icon: "Snowflake", title: "Ice cold", description: "Answer correctly with under 3 seconds left.", test: count((s) => s.guessCloseCalls, 1) }, // prettier-ignore
  { id: "perfect-round", icon: "Trophy", title: "Perfect round", description: "Get every answer right in a round of 5 or more.", test: count((s) => s.guessPerfect, 1) }, // prettier-ignore
  { id: "loop-master", icon: "Repeat", title: "Loop master", description: "Answer 50 event loop questions correctly.", test: count((s) => s.loopCorrect, 50) }, // prettier-ignore
  { id: "tdz-survivor", icon: "Skull", title: "TDZ survivor", description: "Answer 25 hoisting & TDZ questions correctly.", test: count((s) => s.hoistingCorrect, 25) }, // prettier-ignore
  { id: "boss-first", icon: "Award", title: "Boss fight", description: "Beat a boss challenge.", test: count((s) => s.bosses, 1) }, // prettier-ignore
  { id: "boss-all", icon: "Trophy", title: "Boss slayer", description: "Beat every boss challenge.", test: count((s) => s.bosses, BOSS_COUNT) }, // prettier-ignore
  { id: "quiz-first", icon: "Sparkles", title: "Pop quiz", description: "Answer a quiz question correctly.", test: count((s) => s.quizCorrect, 1) }, // prettier-ignore
  { id: "quiz-200", icon: "Brain", title: "Walking reference", description: "Answer 200 quiz questions correctly.", test: count((s) => s.quizCorrect, 200) }, // prettier-ignore
  { id: "quiz-perfect", icon: "Trophy", title: "Full marks", description: "Get every answer right in a quiz of 10 or more.", test: count((s) => s.quizPerfect, 1) }, // prettier-ignore
  { id: "placed", icon: "Rocket", title: "Skipped ahead", description: "Pass a placement quiz.", test: count((s) => s.placements, 1) }, // prettier-ignore
  { id: "streak-3", icon: "Sun", title: "Warming up", description: "Learn 3 days in a row.", test: streak(3) },
  {
    id: "streak-7",
    icon: "CalendarCheck",
    title: "Committed",
    description: "Learn 7 days in a row.",
    xp: 100,
    test: streak(7),
  },
  { id: "streak-30", icon: "Flame", title: "Habit formed", description: "Learn 30 days in a row.", xp: 500, test: streak(30) }, // prettier-ignore
  { id: "streak-100", icon: "Gem", title: "Unstoppable", description: "Learn 100 days in a row.", xp: 2000, test: streak(100) }, // prettier-ignore
  {
    id: "goal-met",
    icon: "Goal",
    title: "Goal!",
    description: "Hit your daily XP goal.",
    test: ({ data, now }) => (data.profile.activity[dateKey(now)] ?? 0) >= data.profile.settings.dailyGoalXp,
  },
  {
    id: "night-owl",
    icon: "Moon",
    title: "Night owl",
    description: "Earn XP between midnight and 5 am.",
    test: ({ data, now }) => now.getHours() < 5 && (data.profile.activity[dateKey(now)] ?? 0) > 0,
  },
  { id: "level-5", icon: "Award", title: "Rising star", description: "Reach level 5.", test: level(5) },
  { id: "level-10", icon: "Medal", title: "Promise keeper", description: "Reach level 10.", test: level(10) },
];

export const achievementById = Object.fromEntries(ACHIEVEMENTS.map((a) => [a.id, a]));
