/** Quiz banks, one file (and one client chunk) per track. */
import type { QuizQuestion } from "../../../src/lib/quiz/types.ts";

export const quizLoaders: (() => Promise<QuizQuestion[]>)[] = [
  () => import("./foundations.ts").then((m) => m.default),
  () => import("./under-the-hood.ts").then((m) => m.default),
  () => import("./advanced-js.ts").then((m) => m.default),
  () => import("./typescript.ts").then((m) => m.default),
  () => import("./node-backend.ts").then((m) => m.default),
  () => import("./senior-frontend.ts").then((m) => m.default),
];
