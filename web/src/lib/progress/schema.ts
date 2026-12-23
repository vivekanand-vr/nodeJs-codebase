/**
 * Progress data (PLATFORM_PLAN.md §11.2), persisted as two keys: jslearn:v1:profile and
 * jslearn:v1:progress. `normalize()` is the single gate for anything read from storage or
 * imported from a backup: it keeps what is well-formed and fills defaults for the rest, so a
 * hand-edited or half-written value can never crash the app.
 */
import { isDateKey, type DateKey } from "./dates.ts";

export const SCHEMA_VERSION = 1;

export interface Streak {
  current: number;
  longest: number;
  lastActiveDate: DateKey | null;
  /** each one forgives a single missed day; earned every 7 streak days, max 2 */
  freezes: number;
}

export interface Settings {
  dailyGoalXp: number;
  reducedMotion: boolean;
  /** sound effects */
  sound: boolean;
}

export interface Profile {
  xp: number;
  streak: Streak;
  /** XP earned per local day */
  activity: Record<DateKey, number>;
  /** achievement id → unlocked at (ISO) */
  achievements: Record<string, string>;
  settings: Settings;
  /** lesson key of the last lesson opened, for "continue where you left off" */
  lastLesson: string | null;
}

export interface ChallengeProgress {
  passed: boolean;
  /** failed runs */
  attempts: number;
  usedHint: boolean;
  usedSolution: boolean;
  /** passed on the first run */
  firstTry: boolean;
  difficulty?: "easy" | "medium" | "hard" | "boss";
  passedAt?: string;
}

export interface LessonProgress {
  status: "in-progress" | "completed";
  stars: 0 | 1 | 2 | 3;
  /** scrolled to the end of the lesson */
  read: boolean;
  /** ids of snippets run at least once */
  snippetsRun: string[];
  challenges: Record<string, ChallengeProgress>;
  /** mini-check question id → whether the first answer was right */
  miniCheck: Record<string, boolean>;
  firstVisited: string;
  lastVisited: string;
  completedAt?: string;
}

export interface PlacementResult {
  score: number;
  total: number;
  passed: boolean;
  takenAt: string;
}

/** Guess the Output totals. Per-question stats and past sessions live in their own keys. */
export interface GuessProgress {
  answered: number;
  correct: number;
  sessions: number;
  /** finished rounds of 5+ questions with every answer right */
  perfectSessions: number;
  bestCombo: number;
  /** correct answers with under 3 seconds left */
  closeCalls: number;
  /** correct answers per topic id */
  topicCorrect: Record<string, number>;
  /** best score per mode + scope (see bestKey in guess/session.ts) */
  bests: Record<string, number>;
}

/** Quiz totals (placement rounds included). */
export interface QuizProgress {
  answered: number;
  correct: number;
  sessions: number;
  /** finished rounds of 10+ questions with every answer right */
  perfectSessions: number;
  bestCombo: number;
  /** per module id, for the "weak topics" list */
  moduleAnswered: Record<string, number>;
  moduleCorrect: Record<string, number>;
  /** best score per mode + scope (see quizBestKey in quiz/session.ts) */
  bests: Record<string, number>;
}

export interface ProgressData {
  profile: Profile;
  lessons: Record<string, LessonProgress>;
  placements: Record<string, PlacementResult>;
  guess: GuessProgress;
  quiz: QuizProgress;
}

export const DAILY_GOALS = [20, 50, 100, 150] as const;

export const defaultProfile = (): Profile => ({
  xp: 0,
  streak: { current: 0, longest: 0, lastActiveDate: null, freezes: 0 },
  activity: {},
  achievements: {},
  settings: { dailyGoalXp: 50, reducedMotion: false, sound: false },
  lastLesson: null,
});

export const emptyGuess = (): GuessProgress => ({
  answered: 0,
  correct: 0,
  sessions: 0,
  perfectSessions: 0,
  bestCombo: 0,
  closeCalls: 0,
  topicCorrect: {},
  bests: {},
});

export const emptyQuiz = (): QuizProgress => ({
  answered: 0,
  correct: 0,
  sessions: 0,
  perfectSessions: 0,
  bestCombo: 0,
  moduleAnswered: {},
  moduleCorrect: {},
  bests: {},
});

export const emptyProgress = (): ProgressData => ({
  profile: defaultProfile(),
  lessons: {},
  placements: {},
  guess: emptyGuess(),
  quiz: emptyQuiz(),
});

/* ── normalization ─────────────────────────────────────────────────────────── */

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v);
const nat = (v: unknown, fallback = 0) =>
  typeof v === "number" && Number.isFinite(v) && v >= 0 ? Math.floor(v) : fallback;
const bool = (v: unknown, fallback = false) => (typeof v === "boolean" ? v : fallback);
const str = (v: unknown): string | undefined => (typeof v === "string" ? v : undefined);
const iso = (v: unknown, fallback: string) => (typeof v === "string" && !Number.isNaN(Date.parse(v)) ? v : fallback);

function entries<T>(v: unknown, map: (value: unknown, key: string) => T | undefined): Record<string, T> {
  const out: Record<string, T> = {};
  if (!isObj(v)) return out;
  for (const [k, raw] of Object.entries(v)) {
    const value = map(raw, k);
    if (value !== undefined) out[k] = value;
  }
  return out;
}

export function normalizeProfile(raw: unknown): Profile {
  const d = defaultProfile();
  if (!isObj(raw)) return d;
  const s = isObj(raw.streak) ? raw.streak : {};
  const set = isObj(raw.settings) ? raw.settings : {};
  const goal = nat(set.dailyGoalXp, d.settings.dailyGoalXp);
  const current = nat(s.current);
  return {
    xp: nat(raw.xp),
    streak: {
      current,
      longest: Math.max(current, nat(s.longest)),
      lastActiveDate: isDateKey(s.lastActiveDate) ? s.lastActiveDate : null,
      freezes: Math.min(2, nat(s.freezes)),
    },
    activity: entries(raw.activity, (v, k) => (isDateKey(k) && nat(v, -1) > 0 ? nat(v) : undefined)),
    achievements: entries(raw.achievements, (v) => (typeof v === "string" ? v : undefined)),
    settings: {
      dailyGoalXp: goal >= 10 && goal <= 1000 ? goal : d.settings.dailyGoalXp,
      reducedMotion: bool(set.reducedMotion),
      sound: bool(set.sound),
    },
    lastLesson: str(raw.lastLesson) ?? null,
  };
}

function normalizeChallenge(raw: unknown): ChallengeProgress | undefined {
  if (!isObj(raw)) return undefined;
  const passed = bool(raw.passed);
  return {
    passed,
    attempts: nat(raw.attempts),
    usedHint: bool(raw.usedHint),
    usedSolution: bool(raw.usedSolution),
    firstTry: passed && bool(raw.firstTry),
    ...(raw.difficulty === "easy" ||
    raw.difficulty === "medium" ||
    raw.difficulty === "hard" ||
    raw.difficulty === "boss"
      ? { difficulty: raw.difficulty }
      : {}),
    ...(passed && str(raw.passedAt) ? { passedAt: str(raw.passedAt) } : {}),
  };
}

export function normalizeLesson(raw: unknown, now = new Date().toISOString()): LessonProgress | undefined {
  if (!isObj(raw)) return undefined;
  const completed = raw.status === "completed";
  const stars = nat(raw.stars);
  const firstVisited = iso(raw.firstVisited, now);
  return {
    status: completed ? "completed" : "in-progress",
    stars: (completed ? Math.min(3, Math.max(1, stars)) : 0) as LessonProgress["stars"],
    read: bool(raw.read),
    snippetsRun: Array.isArray(raw.snippetsRun)
      ? [...new Set(raw.snippetsRun.filter((s): s is string => typeof s === "string"))]
      : [],
    challenges: entries(raw.challenges, normalizeChallenge),
    miniCheck: entries(raw.miniCheck, (v) => (typeof v === "boolean" ? v : undefined)),
    firstVisited,
    lastVisited: iso(raw.lastVisited, firstVisited),
    ...(completed ? { completedAt: iso(raw.completedAt, firstVisited) } : {}),
  };
}

function normalizePlacement(raw: unknown): PlacementResult | undefined {
  if (!isObj(raw) || typeof raw.takenAt !== "string") return undefined;
  const total = nat(raw.total);
  const score = Math.min(nat(raw.score), total);
  return { score, total, passed: total > 0 && score / total >= 0.8, takenAt: raw.takenAt };
}

export function normalizeGuess(raw: unknown): GuessProgress {
  if (!isObj(raw)) return emptyGuess();
  const answered = nat(raw.answered);
  return {
    answered,
    correct: Math.min(nat(raw.correct), answered),
    sessions: nat(raw.sessions),
    perfectSessions: nat(raw.perfectSessions),
    bestCombo: nat(raw.bestCombo),
    closeCalls: nat(raw.closeCalls),
    topicCorrect: entries(raw.topicCorrect, (v) => (nat(v, -1) > 0 ? nat(v) : undefined)),
    bests: entries(raw.bests, (v) => (nat(v, -1) > 0 ? nat(v) : undefined)),
  };
}

export function normalizeQuiz(raw: unknown): QuizProgress {
  if (!isObj(raw)) return emptyQuiz();
  const answered = nat(raw.answered);
  const counts = (v: unknown) => entries(v, (n) => (nat(n, -1) > 0 ? nat(n) : undefined));
  return {
    answered,
    correct: Math.min(nat(raw.correct), answered),
    sessions: nat(raw.sessions),
    perfectSessions: nat(raw.perfectSessions),
    bestCombo: nat(raw.bestCombo),
    moduleAnswered: counts(raw.moduleAnswered),
    moduleCorrect: counts(raw.moduleCorrect),
    bests: counts(raw.bests),
  };
}

export function normalize(raw: unknown): ProgressData {
  const r = isObj(raw) ? raw : {};
  const now = new Date().toISOString();
  return {
    profile: normalizeProfile(r.profile),
    lessons: entries(r.lessons, (v) => normalizeLesson(v, now)),
    placements: entries(r.placements, normalizePlacement),
    guess: normalizeGuess(r.guess),
    quiz: normalizeQuiz(r.quiz),
  };
}
