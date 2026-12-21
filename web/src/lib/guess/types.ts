/**
 * Guess the Output — shapes shared by the question banks (content/questions), the verify
 * script and the app. Type-only and data-only, so Node type stripping can load it.
 *
 * Every question is a multiple-choice quiz: the learner never types an answer, so there is
 * nothing to normalize and nothing to mis-grade. Each option is the exact console output
 * (lines joined with "\n"), which scripts/verify-questions.ts checks against a real run.
 */

export type Difficulty = 1 | 2 | 3;

export const TOPIC_IDS = [
  "coercion",
  "equality",
  "hoisting",
  "scope",
  "this",
  "prototypes",
  "event-loop",
  "promises",
  "generators",
  "arrays",
  "objects",
  "classes",
  "modern-js",
] as const;
export type TopicId = (typeof TOPIC_IDS)[number];

export interface GuessQuestion {
  /** `go-<topic>-<nnn>`, unique across the bank */
  id: string;
  topic: TopicId;
  difficulty: Difficulty;
  language: "js";
  /** the program shown to the learner and run by the verifier / "▶ Run it" */
  code: string;
  /** the correct console output, lines joined with "\n" — also one of `options` */
  answer: string;
  /** 4 options in a fixed order (the app shuffles them with a seeded shuffle) */
  options: string[];
  /** why the answer is what it is — markdown-lite: `code` and **bold** */
  explanation: string;
  /** `order` marks questions about the order of several log lines (Event Loop Order mode) */
  tags: string[];
}

export type GuessMode = "classic" | "blitz" | "survival" | "ordering";
export type DifficultyFilter = "mixed" | Difficulty;
