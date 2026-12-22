/** The three questions at the end of a lesson (§9.3). Server-side: used at build time. */
import { quizLoaders } from "../../../content/questions/quiz/index.ts";
import { arrange, type PlayItem } from "./select.ts";

export const MINI_CHECK_SIZE = 3;

export async function miniCheckFor(lessonKey: string): Promise<PlayItem[]> {
  const banks = await Promise.all(quizLoaders.map((load) => load()));
  return banks
    .flat()
    .filter((q) => q.lesson === lessonKey)
    .slice(0, MINI_CHECK_SIZE)
    .map((q) => arrange(q, "mini-check"));
}
