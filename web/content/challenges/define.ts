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

/** TypeScript source from lines: for code with backticks or `${`, which `js` cannot hold. */
export const src = (...lines: string[]) => lines.join("\n");

/**
 * A TypeScript challenge graded by the type checker (`typeTests`), and optionally by running it
 * (`tests`). The code itself must also compile.
 */
export function t(
  difficulty: Difficulty,
  id: string,
  title: string,
  prompt: string,
  starter: string,
  typeTests: [name: string, code: string][],
  hints: string[],
  solution: string,
  tests: [name: string, code: string][] = [],
): Challenge {
  return {
    ...c(difficulty, id, title, prompt, starter, tests, hints, solution),
    language: "ts",
    mustCompile: true,
    typeTests: typeTests.map(([name, code]) => ({ name, code })),
  };
}
