/** Coding challenges (content/challenges). Plain data — safe to send to the client. */
import type { TestSpec } from "../sandbox/protocol.ts";

export type Difficulty = "easy" | "medium" | "hard" | "boss";

export interface Challenge {
  /** unique within its lesson */
  id: string;
  title: string;
  difficulty: Difficulty;
  language: "js" | "ts";
  /** short markdown-ish text: paragraphs, `code`, **bold** */
  prompt: string;
  starterCode: string;
  /** run after the user's code, in the same scope; `assert.*`, `await` allowed */
  tests?: TestSpec[];
  /** the program must print exactly these lines */
  expectedConsole?: string[];
  /** TS: the code must type-check with zero errors */
  mustCompile?: boolean;
  /** TS: the code must fail with this error code (e.g. 2322) */
  mustNotCompile?: number;
  /**
   * TS: type-level assertions checked after the user's code, using `Expect<Equal<A, B>>`.
   * A compiler error inside one fails it (see src/lib/typecheck/program.ts).
   */
  typeTests?: { name: string; code: string }[];
  hints: string[];
  solution: string;
  xp: number;
}
