/** A round's settings travel in the URL (`/guess/play/?mode=…`), so a refresh replays the same questions. */
import { LENGTHS, type SessionConfig } from "./select.ts";
import { MODES } from "./records.ts";
import { TOPIC_IDS, type DifficultyFilter, type GuessMode, type TopicId } from "./types.ts";

export const MODE_INFO: Record<GuessMode, { label: string; icon: string; blurb: string }> = {
  classic: { label: "Classic", icon: "⏱️", blurb: "A fixed round. Every question has its own timer — 30, 45 or 60 seconds." },
  blitz: { label: "Blitz", icon: "⚡", blurb: "90 seconds on one clock, +3 s for every correct answer. As many as you can." },
  survival: { label: "Survival", icon: "❤️", blurb: "3 lives. Wrong answers and timeouts cost one, and the timer shrinks as you go." },
  ordering: { label: "Event Loop Order", icon: "🔁", blurb: "In what order do the log lines print? Sync, microtasks, timers and async." },
}; // prettier-ignore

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
