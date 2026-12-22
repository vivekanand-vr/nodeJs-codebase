/**
 * Compact authoring for challenges. Code is written with the `js` tag (String.raw), so regex
 * backslashes survive; avoid backticks and `${` inside it.
 */
import type { Challenge, Difficulty } from "../../src/lib/content/challenge-types.ts";

export const js = String.raw;

const XP: Record<Difficulty, number> = { easy: 20, medium: 35, hard: 50, boss: 250 };

export function c(
  difficulty: Difficulty,
  id: string,
  title: string,
  prompt: string,
  starter: string,
  tests: [name: string, code: string][],
  hints: string[],
  solution: string,
): Challenge {
  return {
    id,
    title,
    difficulty,
    language: "js",
    prompt,
    starterCode: `${starter.trim()}\n`,
    tests: tests.map(([name, code]) => ({ name, code })),
    hints,
    solution: `${solution.trim()}\n`,
    xp: XP[difficulty],
  };
}
