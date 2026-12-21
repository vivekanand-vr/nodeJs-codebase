/** Builds the question list of a session: filter, weighted pick without repeats, shuffled options. */
import { rng, shuffle } from "./rng.ts";
import { weightFor, type QuestionStat } from "./srs.ts";
import type { DifficultyFilter, GuessMode, GuessQuestion, TopicId } from "./types.ts";

export interface SessionConfig {
  mode: GuessMode;
  topics: TopicId[];
  difficulty: DifficultyFilter;
  /** questions in a Classic / Ordering round (Blitz and Survival run until the clock or lives are gone) */
  length: number;
  seed: string;
  /** play exactly these questions (the "retry missed" round) */
  ids?: string[];
}

export interface PlayQuestion {
  q: GuessQuestion;
  /** the options in the order shown to this learner */
  options: string[];
}

export const LENGTHS = [10, 20, 30] as const;
/** the most a Blitz or Survival round can ask */
export const OPEN_ENDED_CAP = 100;

export const isOrdering = (q: GuessQuestion) => q.tags.includes("order");

/** Which questions a config allows. */
export function eligible(pool: GuessQuestion[], c: Pick<SessionConfig, "mode" | "topics" | "difficulty" | "ids">) {
  if (c.ids) {
    const want = new Set(c.ids);
    return pool.filter((q) => want.has(q.id));
  }
  return pool.filter(
    (q) =>
      (c.topics.length === 0 || c.topics.includes(q.topic)) &&
      (c.difficulty === "mixed" || q.difficulty === c.difficulty) &&
      (c.mode !== "ordering" || isOrdering(q)),
  );
}

export function buildQueue(
  pool: GuessQuestion[],
  config: SessionConfig,
  stats: Record<string, QuestionStat | undefined> = {},
  now = Date.now(),
): PlayQuestion[] {
  const random = rng(config.seed);
  const candidates = eligible(pool, config);
  // Efraimidis–Spirakis: key = u^(1/weight); the highest keys are a weighted sample without repeats
  const keyed = candidates
    .map((q) => ({ q, key: Math.pow(random(), 1 / weightFor(stats[q.id], now)) }))
    .sort((a, b) => b.key - a.key || a.q.id.localeCompare(b.q.id))
    .map((x) => x.q);
  const open = config.mode === "blitz" || config.mode === "survival";
  const size = config.ids ? keyed.length : open ? OPEN_ENDED_CAP : config.length;
  return keyed.slice(0, size).map((q) => ({ q, options: shuffle(q.options, rng(`${config.seed}:${q.id}`)) }));
}
