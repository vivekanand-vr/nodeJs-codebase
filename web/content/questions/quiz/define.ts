/**
 * Authoring helpers. One `lesson(key)` block per lesson; the first argument of every helper is
 * the difficulty (1–3). In `s` and `f` the FIRST option is the correct one (they are shuffled
 * when played); in `m` the correct and wrong options are passed separately.
 */
import type { Difficulty, QuizKind, QuizQuestion } from "../../../src/lib/quiz/types.ts";

interface Extra {
  code?: string;
  /** expected console output, checked by verify-quiz */
  prints?: string;
  ts?: boolean;
}

export function bank(prefix: string, typescript = false) {
  const list: QuizQuestion[] = [];
  function lesson(key: string) {
    const add = (
      difficulty: Difficulty,
      kind: QuizKind,
      prompt: string,
      options: string[],
      answer: number[],
      explanation: string,
      x: Extra & { left?: string[] } = {},
    ) => {
      // prettier-ignore
      list.push({
        id: `qz-${prefix}-${String(list.length + 1).padStart(3, "0")}`,
        lesson: key,
        difficulty,
        kind,
        prompt,
        ...(x.code ? { code: x.code.replace(/^\n/, "").replace(/\s+$/, "") } : {}),
        language: (x.ts ?? typescript) ? "ts" : "js",
        options,
        ...(x.left ? { left: x.left } : {}),
        answer,
        explanation,
        ...(x.prints !== undefined ? { prints: x.prints } : {}),
      });
    };
    return {
      /** single choice */
      s: (d: Difficulty, prompt: string, options: string[], why: string, x?: Extra) => add(d, "single", prompt, options, [0], why, x), // prettier-ignore
      /** multi-select */
      m: (d: Difficulty, prompt: string, right: string[], wrong: string[], why: string, x?: Extra) => add(d, "multi", prompt, [...right, ...wrong], right.map((_, i) => i), why, x), // prettier-ignore
      /** true / false */
      t: (d: Difficulty, statement: string, truth: boolean, why: string, x?: Extra) => add(d, "boolean", statement, ["True", "False"], [truth ? 0 : 1], why, x), // prettier-ignore
      /** fill the ___ blank */
      f: (d: Difficulty, prompt: string, code: string, options: string[], why: string, x?: Extra) => add(d, "fill", prompt, options, [0], why, { ...x, code }), // prettier-ignore
      /** click the line (1-based) */
      l: (d: Difficulty, prompt: string, code: string, line: number, why: string, x?: Extra) => add(d, "line", prompt, [], [line], why, { ...x, code }), // prettier-ignore
      /** match pairs */
      p: (d: Difficulty, prompt: string, pairs: [string, string][], why: string, x?: Extra) => add(d, "match", prompt, pairs.map((p) => p[1]), pairs.map((_, i) => i), why, { ...x, left: pairs.map((p) => p[0]) }), // prettier-ignore
    };
  }
  return { lesson, list };
}
