/** Guess the Output questions as quiz questions, so the Review deck can replay both kinds. */
import type { GuessQuestion } from "../guess/types.ts";
import type { QuizQuestion } from "./types.ts";

export function fromGuess(q: GuessQuestion): QuizQuestion {
  return {
    id: q.id,
    lesson: "", // not tied to a lesson
    difficulty: q.difficulty,
    kind: "single",
    prompt: "What does this print?",
    code: q.code,
    language: q.language,
    options: q.options,
    answer: [q.options.indexOf(q.answer)],
    explanation: q.explanation,
  };
}
