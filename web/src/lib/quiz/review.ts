/** The review deck (§9.7): everything answered wrong that is not yet in the last Leitner box. */
import type { QuestionStat } from "../guess/srs.ts";

export const REVIEW_SIZE = 20;

export function reviewDeck(stats: Record<string, QuestionStat>, now = Date.now()) {
  const deck = Object.entries(stats)
    .filter(([, s]) => s.wrong > 0 && s.box < 5)
    .sort(([a, x], [b, y]) => x.nextDue - y.nextDue || a.localeCompare(b));
  return {
    all: deck.map(([id]) => id),
    due: deck.filter(([, s]) => s.nextDue <= now).map(([id]) => id),
    boxes: [1, 2, 3, 4].map((box) => deck.filter(([, s]) => s.box === box).length),
  };
}
