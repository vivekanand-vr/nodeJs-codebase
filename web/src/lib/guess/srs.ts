/**
 * Light spaced repetition (PLATFORM_PLAN.md §10.4): Leitner boxes 1–5. A correct answer moves
 * a question up a box, a wrong one sends it back to box 1 and makes it due immediately.
 */

export interface QuestionStat {
  seen: number;
  correct: number;
  wrong: number;
  box: 1 | 2 | 3 | 4 | 5;
  /** epoch ms when the question is due again */
  nextDue: number;
}

/** days until due, per box */
export const BOX_DAYS = [0, 1, 3, 7, 14] as const;
const DAY = 86_400_000;

export const newStat = (): QuestionStat => ({ seen: 0, correct: 0, wrong: 0, box: 1, nextDue: 0 });

export function updateStat(prev: QuestionStat | undefined, correct: boolean, now: number): QuestionStat {
  const s = prev ?? newStat();
  const box = (correct ? Math.min(5, s.box + 1) : 1) as QuestionStat["box"];
  return {
    seen: s.seen + 1,
    correct: s.correct + (correct ? 1 : 0),
    wrong: s.wrong + (correct ? 0 : 1),
    box,
    nextDue: now + BOX_DAYS[box - 1] * DAY,
  };
}

/** Selection weight: unseen 3 · box 1 → 3 · box 2 → 2 · box 3+ → 1, doubled when due. */
export function weightFor(stat: QuestionStat | undefined, now: number): number {
  if (!stat || stat.seen === 0) return 3;
  const base = stat.box === 1 ? 3 : stat.box === 2 ? 2 : 1;
  return stat.nextDue <= now ? base * 2 : base;
}
