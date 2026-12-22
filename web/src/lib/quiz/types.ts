/**
 * Quiz — shapes shared by the banks (content/questions/quiz), the verify script and the app.
 * Type-only and data-only, so Node type stripping can load it.
 *
 * Every answer is picked, never typed. A response is a list of numbers, whose meaning depends
 * on the kind (see grade.ts).
 */
import type { Difficulty } from "../guess/types.ts";

export type { Difficulty };

export type QuizKind =
  | "single" // one correct option
  | "multi" // several correct options
  | "boolean" // true / false
  | "fill" // pick what goes in the blank (___) of the code
  | "line" // click the line that fails
  | "match"; // pair each left item with a right item

export interface QuizQuestion {
  /** `qz-<file>-<nnn>` */
  id: string;
  /** lesson key `<moduleId>/<slug>`: gives the scope, the "Learn more" link and the mini-check */
  lesson: string;
  difficulty: Difficulty;
  kind: QuizKind;
  prompt: string;
  code?: string;
  language: "js" | "ts";
  /** the choices; for "match", the right-hand column in the order that pairs with `left`; empty for "line" */
  options: string[];
  /** "match" only */
  left?: string[];
  /** correct option indexes; for "line" the 1-based line number; for "match" 0..n-1 */
  answer: number[];
  explanation: string;
  /** console output the code must produce (fill: with the right option in the blank); checked by verify-quiz */
  prints?: string;
}

export type QuizMode = "classic" | "exam" | "survival";
export const QUIZ_MODES: readonly QuizMode[] = ["classic", "exam", "survival"];
export const QUIZ_LENGTHS = [10, 20, 50] as const;
/** seconds per question; 0 = no timer */
export const QUIZ_TIMERS = [0, 15, 30, 60] as const;

export const moduleOf = (q: Pick<QuizQuestion, "lesson">) => q.lesson.split("/")[0];
export const BLANK = "___";
