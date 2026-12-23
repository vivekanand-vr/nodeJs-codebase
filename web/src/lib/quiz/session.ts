/** One quiz round as pure functions; the page owns the clock and passes in the time taken. */
import { scoreAnswer, SURVIVAL, xpForPoints } from "../guess/scoring.ts";
import { isCorrect } from "./grade.ts";
import type { PlayItem, QuizConfig } from "./select.ts";

export interface QuizAnswer {
  id: string;
  /** module id ("" for a Guess question replayed in review) */
  module: string;
  /** null when time ran out */
  response: number[] | null;
  correct: boolean;
  points: number;
  xp: number;
  combo: number;
  elapsedMs: number;
}

export interface QuizState {
  config: QuizConfig;
  queue: PlayItem[];
  index: number;
  score: number;
  combo: number;
  bestCombo: number;
  lives: number;
  correct: number;
  answers: QuizAnswer[];
  endReason: "completed" | "lives" | "quit" | null;
}

export function startQuiz(config: QuizConfig, queue: PlayItem[]): QuizState {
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
    endReason: queue.length ? null : "completed",
  };
}

/** Time limit of a question in ms; 0 = no limit. Matching and multi-select get half as much again. */
export function limitMs(config: QuizConfig, item: PlayItem | undefined): number {
  if (!config.timer || !item) return 0;
  const long = item.q.kind === "match" || item.q.kind === "multi";
  return config.timer * 1000 * (long ? 1.5 : 1);
}

export function answerQuiz(s: QuizState, response: number[] | null, elapsedMs: number) {
  const item = s.queue[s.index];
  if (!item || s.endReason) throw new Error("the round is over");
  const limit = limitMs(s.config, item);
  const late = limit > 0 && elapsedMs > limit;
  const given = late ? null : response;
  const correct = isCorrect(item.q, given);
  const combo = correct ? s.combo + 1 : 0;
  const points = correct ? scoreAnswer(item.q.difficulty, combo, limit - elapsedMs, limit).points : 0;
  const record: QuizAnswer = {
    id: item.q.id,
    module: item.q.lesson.split("/")[0],
    response: given,
    correct,
    points,
    xp: xpForPoints(points),
    combo,
    elapsedMs: Math.max(0, limit ? Math.min(elapsedMs, limit) : elapsedMs),
  };
  const state: QuizState = {
    ...s,
    index: s.index + 1,
    score: s.score + points,
    combo,
    bestCombo: Math.max(s.bestCombo, combo),
    correct: s.correct + (correct ? 1 : 0),
    lives: s.config.mode === "survival" && !correct ? s.lives - 1 : s.lives,
    answers: [...s.answers, record],
  };
  if (state.config.mode === "survival" && state.lives <= 0) state.endReason = "lives";
  else if (state.index >= state.queue.length) state.endReason = "completed";
  return { state, record };
}

export const quitQuiz = (s: QuizState): QuizState => (s.endReason ? s : { ...s, endReason: "quit" });
export const quizXp = (s: QuizState) => s.answers.reduce((n, a) => n + a.xp, 0);

/** Groups personal bests; "retry missed", review and placement rounds set none (empty key). */
export function quizBestKey(c: QuizConfig): string {
  if (c.ids || c.placement) return "";
  const scope = c.modules.length ? [...c.modules].sort().join("+") : "all";
  const length = c.mode === "survival" ? "" : `:${c.length}`;
  return `${c.mode}:${scope}:${c.difficulty}${length}:${c.timer}`;
}
