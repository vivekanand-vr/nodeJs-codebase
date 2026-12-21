/**
 * Authoring helper. A question is written as
 *   q(difficulty, code, answer, [three wrong options], explanation, tags?)
 * and gets its id and option list from the helper, so a bank file stays compact.
 * Wrong options should be what a learner with a specific misconception would answer.
 */
import type { Difficulty, GuessQuestion, TopicId } from "../../../src/lib/guess/types.ts";

export function bank(topic: TopicId, prefix: string) {
  const list: GuessQuestion[] = [];
  const q = (
    difficulty: Difficulty,
    code: string,
    answer: string,
    wrong: [string, string, string],
    explanation: string,
    tags: string[] = [],
  ) => {
    list.push({
      id: `go-${prefix}-${String(list.length + 1).padStart(3, "0")}`,
      topic,
      difficulty,
      language: "js",
      code: code.replace(/^\n/, "").replace(/\s+$/, ""),
      answer,
      options: [answer, ...wrong],
      explanation,
      tags,
    });
  };
  return { q, list };
}
