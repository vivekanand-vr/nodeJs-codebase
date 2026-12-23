/** Loads the quiz banks on demand (a chunk per track). */
import { quizLoaders } from "../../../content/questions/quiz/index.ts";
import type { QuizQuestion } from "./types.ts";

let cache: Promise<QuizQuestion[]> | null = null;

export const loadQuiz = (): Promise<QuizQuestion[]> =>
  (cache ??= Promise.all(quizLoaders.map((load) => load())).then((banks) => banks.flat()));
