/** Grading. `response` is what the learner picked, in original (unshuffled) option indexes. */
import type { QuizQuestion } from "./types.ts";

export function isCorrect(q: QuizQuestion, response: readonly number[] | null): boolean {
  if (!response || response.length !== q.answer.length) return false;
  // multi: a set, so order does not matter. match: response[i] is the right item chosen for left item i.
  if (q.kind === "multi") {
    const picked = new Set(response);
    return picked.size === q.answer.length && q.answer.every((a) => picked.has(a));
  }
  return q.answer.every((a, i) => response[i] === a);
}

/** Whether there is enough picked to submit. */
export function isComplete(q: QuizQuestion, response: readonly number[]): boolean {
  if (q.kind === "match") return response.length === q.options.length && response.every((r) => r >= 0);
  return response.length > 0;
}

/** Kinds answered with a single click; the others need a Submit button. */
export const submitsOnClick = (q: QuizQuestion) => q.kind !== "multi" && q.kind !== "match";

/** The correct answer as text, for results and review. */
export function answerText(q: QuizQuestion, response: readonly number[] = q.answer): string {
  if (q.kind === "line") return `Line ${response[0]}`;
  if (q.kind === "match") return (q.left ?? []).map((l, i) => `${l} → ${q.options[response[i]] ?? "?"}`).join("\n");
  return response.map((i) => q.options[i]).join("\n");
}
