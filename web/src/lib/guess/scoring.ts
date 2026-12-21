/**
 * Scoring for Guess the Output (PLATFORM_PLAN.md §10.2):
 *   points = base[difficulty] + round(base · 0.5 · timeRemaining / timeLimit)   (speed bonus up to +50%)
 *   points *= combo multiplier (1× → 1.5× at 3 in a row → 2× at 5 → 3× at 10)
 * XP earned is points / 10.
 */
import type { Difficulty, GuessMode } from "./types.ts";

export const BASE_POINTS: Record<Difficulty, number> = { 1: 100, 2: 200, 3: 300 };

/** Per-question time limit of Classic mode, in seconds (§9.4). */
export const CLASSIC_SECONDS: Record<Difficulty, number> = { 1: 30, 2: 45, 3: 60 };

export const BLITZ = { startSeconds: 90, bonusSeconds: 3, referenceSeconds: 15 } as const;
export const SURVIVAL = { lives: 3, shrinkEvery: 5, shrinkSeconds: 3, minSeconds: 8 } as const;
/** Ordering questions have longer outputs to compare. */
export const ORDERING_EXTRA_SECONDS = 15;

export function comboMultiplier(combo: number): number {
  if (combo >= 10) return 3;
  if (combo >= 5) return 2;
  if (combo >= 3) return 1.5;
  return 1;
}

/**
 * Seconds a question may take. Blitz has one shared clock, so its per-question value is only
 * the reference used for the speed bonus.
 */
export function limitSeconds(mode: GuessMode, difficulty: Difficulty, correctSoFar: number): number {
  switch (mode) {
    case "classic":
      return CLASSIC_SECONDS[difficulty];
    case "ordering":
      return CLASSIC_SECONDS[difficulty] + ORDERING_EXTRA_SECONDS;
    case "survival": {
      const shrink = Math.floor(correctSoFar / SURVIVAL.shrinkEvery) * SURVIVAL.shrinkSeconds;
      return Math.max(SURVIVAL.minSeconds, CLASSIC_SECONDS[difficulty] - shrink);
    }
    case "blitz":
      return BLITZ.referenceSeconds;
  }
}

export interface Score {
  base: number;
  /** speed bonus before the multiplier */
  bonus: number;
  multiplier: number;
  points: number;
}

/** @param combo the streak *including* this correct answer */
export function scoreAnswer(difficulty: Difficulty, combo: number, remainingMs: number, limitMs: number): Score {
  const base = BASE_POINTS[difficulty];
  const share = limitMs > 0 ? Math.min(1, Math.max(0, remainingMs / limitMs)) : 0;
  const bonus = Math.round(base * 0.5 * share);
  const multiplier = comboMultiplier(combo);
  return { base, bonus, multiplier, points: Math.round((base + bonus) * multiplier) };
}

export const xpForPoints = (points: number) => Math.round(points / 10);
