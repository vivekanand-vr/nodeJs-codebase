/** Builds a quiz round: filter by scope and difficulty, weighted pick without repeats, shuffled options. */
import { rng, shuffle } from "../guess/rng.ts";
import { weightFor, type QuestionStat } from "../guess/srs.ts";
import { moduleOf, type Difficulty, type QuizMode, type QuizQuestion } from "./types.ts";

export interface QuizConfig {
  mode: QuizMode;
  /** module ids in scope; empty = everything */
  modules: string[];
  difficulty: "mixed" | Difficulty;
  length: number;
  /** seconds per question, 0 = off */
  timer: number;
  seed: string;
  /** play exactly these questions (review, retry missed) */
  ids?: string[];
  /** track id when this round is a placement quiz */
  placement?: string;
}

export interface PlayItem {
  q: QuizQuestion;
  /** option indexes in the order shown (for "match", the order of the right-hand choices) */
  order: number[];
}

export const PLACEMENT_LENGTH = 10;
export const PLACEMENT_PASS = 0.8;
export const SURVIVAL_CAP = 100;

export function eligible(pool: QuizQuestion[], c: Pick<QuizConfig, "modules" | "difficulty" | "ids">) {
  if (c.ids) {
    const want = new Set(c.ids);
    return pool.filter((q) => want.has(q.id));
  }
  const modules = new Set(c.modules);
  return pool.filter(
    (q) => (!modules.size || modules.has(moduleOf(q))) && (c.difficulty === "mixed" || q.difficulty === c.difficulty),
  );
}

export function arrange(q: QuizQuestion, seed: string): PlayItem {
  const order = q.options.map((_, i) => i);
  // True/False reads best in its natural order
  return { q, order: q.kind === "boolean" ? order : shuffle(order, rng(`${seed}:${q.id}`)) };
}

export function buildQueue(
  pool: QuizQuestion[],
  config: QuizConfig,
  stats: Record<string, QuestionStat | undefined> = {},
  now = Date.now(),
): PlayItem[] {
  const random = rng(config.seed);
  const picked = eligible(pool, config)
    .map((q) => ({ q, key: Math.pow(random(), 1 / weightFor(stats[q.id], now)) }))
    .sort((a, b) => b.key - a.key || a.q.id.localeCompare(b.q.id))
    .map((x) => x.q);
  const size = config.ids ? picked.length : config.mode === "survival" ? SURVIVAL_CAP : config.length;
  return picked.slice(0, size).map((q) => arrange(q, config.seed));
}
