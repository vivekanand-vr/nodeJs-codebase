/**
 * The state machine of one Guess the Output round, as pure functions. The page owns the
 * clock and passes in how long the learner took, so everything here is unit-testable.
 */
import type { PlayQuestion, SessionConfig } from "./select.ts";
import { BLITZ, limitSeconds, scoreAnswer, SURVIVAL, xpForPoints } from "./scoring.ts";
import type { Difficulty, TopicId } from "./types.ts";

export interface AnswerRecord {
  id: string;
  topic: TopicId;
  difficulty: Difficulty;
  /** the option picked; null when time ran out */
  chosen: string | null;
  correct: boolean;
  points: number;
  xp: number;
  /** the combo after this answer */
  combo: number;
  elapsedMs: number;
  remainingMs: number;
}

export type EndReason = "completed" | "lives" | "time" | "quit";

export interface SessionState {
  config: SessionConfig;
  queue: PlayQuestion[];
  index: number;
  score: number;
  combo: number;
  bestCombo: number;
  lives: number;
  correct: number;
  answers: AnswerRecord[];
  /** Blitz: milliseconds left on the shared clock (excludes the question in progress) */
  clockMs: number;
  endReason: EndReason | null;
}

export function startSession(config: SessionConfig, queue: PlayQuestion[]): SessionState {
  return {
    config,
    queue,
    index: 0,
    score: 0,
    combo: 0,
    bestCombo: 0,
    lives: config.mode === "survival" ? SURVIVAL.lives : 0,
    correct: 0,
    answers: [],
    clockMs: BLITZ.startSeconds * 1000,
    endReason: queue.length ? null : "completed",
  };
}

export const currentQuestion = (s: SessionState) => s.queue[s.index];

/** Milliseconds the current question may take: its own limit, capped by the Blitz clock. */
export function questionLimitMs(s: SessionState): number {
  const item = currentQuestion(s);
  if (!item) return 0;
  return limitSeconds(s.config.mode, item.q.difficulty, s.correct) * 1000;
}

/** Hard deadline for the current question (Blitz: whatever is left on the shared clock). */
export function deadlineMs(s: SessionState): number {
  return s.config.mode === "blitz" ? s.clockMs : questionLimitMs(s);
}

/** @param chosen the option picked, or null on a timeout */
export function answer(
  s: SessionState,
  chosen: string | null,
  elapsedMs: number,
): { state: SessionState; record: AnswerRecord } {
  // prettier-ignore
  const item = currentQuestion(s);
  if (!item || s.endReason) throw new Error("the session is over");
  const { q } = item;
  const deadline = deadlineMs(s);
  const timedOut = chosen === null || elapsedMs > deadline;
  const correct = !timedOut && chosen === q.answer;
  const elapsed = Math.min(Math.max(0, elapsedMs), deadline);
  const limit = questionLimitMs(s);
  const remainingMs = Math.max(0, limit - elapsed);

  const combo = correct ? s.combo + 1 : 0;
  const { points } = correct ? scoreAnswer(q.difficulty, combo, remainingMs, limit) : { points: 0 };
  const record: AnswerRecord = {
    id: q.id,
    topic: q.topic,
    difficulty: q.difficulty,
    chosen: timedOut ? null : chosen,
    correct,
    points,
    xp: correct ? xpForPoints(points) : 0,
    combo,
    elapsedMs: elapsed,
    remainingMs,
  };

  const state: SessionState = {
    ...s,
    index: s.index + 1,
    score: s.score + points,
    combo,
    bestCombo: Math.max(s.bestCombo, combo),
    correct: s.correct + (correct ? 1 : 0),
    lives: s.config.mode === "survival" && !correct ? s.lives - 1 : s.lives,
    answers: [...s.answers, record],
    clockMs: s.config.mode === "blitz" ? Math.max(0, s.clockMs - elapsed + (correct ? BLITZ.bonusSeconds * 1000 : 0)) : s.clockMs, // prettier-ignore
    endReason: null,
  };
  if (state.config.mode === "survival" && state.lives <= 0) state.endReason = "lives";
  else if (state.config.mode === "blitz" && state.clockMs <= 0) state.endReason = "time";
  else if (state.index >= state.queue.length) state.endReason = "completed";
  return { state, record };
}

/** End a round early (the learner quit). */
export const quit = (s: SessionState): SessionState => (s.endReason ? s : { ...s, endReason: "quit" });

export const totalXp = (s: SessionState) => s.answers.reduce((n, a) => n + a.xp, 0);
export const accuracy = (s: SessionState) => (s.answers.length ? s.correct / s.answers.length : 0);

/** A key that groups personal bests: mode + scope ("all" or the sorted topics) + difficulty + length. */
export function bestKey(c: SessionConfig): string {
  const scope = c.topics.length ? [...c.topics].sort().join("+") : "all";
  const length = c.mode === "classic" || c.mode === "ordering" ? `:${c.length}` : "";
  return `${c.mode}:${scope}:${c.difficulty}${length}`;
}
