/** A round's settings travel in the URL (`/guess/play/?mode=…`), so a refresh replays the same questions. */
import type { IconName } from "../icons.ts";
import { LENGTHS, type SessionConfig } from "./select.ts";
import { MODES } from "./records.ts";
import { TOPIC_IDS, type DifficultyFilter, type GuessMode, type TopicId } from "./types.ts";

export const MODE_INFO: Record<GuessMode, { label: string; icon: IconName; blurb: string }> = {
  classic: { label: "Classic", icon: "Timer", blurb: "A fixed round of 10–30 questions, each on its own timer." },
  blitz: { label: "Blitz", icon: "Zap", blurb: "One shared clock. Answer as many as you can." },
  survival: { label: "Survival", icon: "Heart", blurb: "Keep going until you run out of lives." },
  ordering: {
    label: "Event Loop Order",
    icon: "ListOrdered",
    blurb: "Which line logs first? Sync, microtasks and timers.",
  },
};

type Params = { get(name: string): string | null };

export function parseConfig(params: Params, fallbackSeed: string): SessionConfig {
  const mode = MODES.find((m) => m === params.get("mode")) ?? "classic";
  const topics = (params.get("topics") ?? "")
    .split(",")
    .filter((t): t is TopicId => (TOPIC_IDS as readonly string[]).includes(t));
  const d = params.get("diff");
  const difficulty: DifficultyFilter = d === "1" ? 1 : d === "2" ? 2 : d === "3" ? 3 : "mixed";
  const length = LENGTHS.find((n) => String(n) === params.get("n")) ?? 10;
  const seed = /^[\w-]{1,40}$/.test(params.get("seed") ?? "") ? params.get("seed")! : fallbackSeed;
  const ids = (params.get("ids") ?? "").split(",").filter((id) => /^go-[a-z-]+-\d{3}$/.test(id)).slice(0, 100); // prettier-ignore
  return { mode, topics: [...new Set(topics)], difficulty, length, seed, ...(ids.length ? { ids } : {}) };
}

export function configToQuery(c: SessionConfig): string {
  const q = new URLSearchParams({ mode: c.mode, diff: String(c.difficulty), n: String(c.length), seed: c.seed });
  if (c.topics.length) q.set("topics", c.topics.join(","));
  if (c.ids?.length) q.set("ids", c.ids.join(","));
  return q.toString();
}

export const newSeed = () => Math.random().toString(36).slice(2, 8);
