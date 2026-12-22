/** A round's settings travel in the URL (`/quiz/play/?…`), so a refresh replays the same questions. */
import type { IconName } from "../icons.ts";
import { PLACEMENT_LENGTH, type QuizConfig } from "./select.ts";
import { QUIZ_LENGTHS, QUIZ_MODES, QUIZ_TIMERS, type QuizMode } from "./types.ts";

export const QUIZ_MODE_INFO: Record<QuizMode, { label: string; icon: IconName; blurb: string }> = {
  classic: { label: "Classic", icon: "Target", blurb: "Feedback and an explanation after every question." },
  exam: { label: "Exam", icon: "GraduationCap", blurb: "No feedback until the end. Then review everything." },
  survival: { label: "Survival", icon: "Heart", blurb: "3 lives. Keep going for as long as you last." },
};

type Params = { get(name: string): string | null };
const ID = /^(qz|go)-[a-z-]+-\d{3}$/;
const SLUG = /^[a-z0-9-]{1,60}$/;

export function parseQuizConfig(params: Params, fallbackSeed: string): QuizConfig {
  const seed = /^[\w-]{1,40}$/.test(params.get("seed") ?? "") ? params.get("seed")! : fallbackSeed;
  const list = (name: string, re: RegExp, max: number) => [...new Set((params.get(name) ?? "").split(",").filter((v) => re.test(v)))].slice(0, max); // prettier-ignore
  const modules = list("modules", SLUG, 60);
  const placement = SLUG.test(params.get("placement") ?? "") ? params.get("placement")! : undefined;
  if (placement) return { mode: "exam", modules, difficulty: "mixed", length: PLACEMENT_LENGTH, timer: 0, seed, placement }; // prettier-ignore
  const d = params.get("diff");
  const ids = list("ids", ID, 100);
  return {
    mode: QUIZ_MODES.find((m) => m === params.get("mode")) ?? "classic",
    modules,
    difficulty: d === "1" ? 1 : d === "2" ? 2 : d === "3" ? 3 : "mixed",
    length: QUIZ_LENGTHS.find((n) => String(n) === params.get("n")) ?? 10,
    timer: QUIZ_TIMERS.find((n) => String(n) === params.get("t")) ?? 30,
    seed,
    ...(ids.length ? { ids } : {}),
  };
}

export function quizQuery(c: QuizConfig): string {
  const q = new URLSearchParams({ seed: c.seed });
  if (c.modules.length) q.set("modules", c.modules.join(","));
  if (c.placement) {
    q.set("placement", c.placement);
  } else {
    q.set("mode", c.mode);
    q.set("diff", String(c.difficulty));
    q.set("n", String(c.length));
    q.set("t", String(c.timer));
    if (c.ids?.length) q.set("ids", c.ids.join(","));
  }
  return q.toString();
}

/** A round over exactly these questions (retry missed, review): feedback on, no timer. */
export const retryHref = (ids: string[], seed: string) =>
  `/quiz/play/?${quizQuery({ mode: "classic", modules: [], difficulty: "mixed", length: 10, timer: 0, seed, ids })}`;
