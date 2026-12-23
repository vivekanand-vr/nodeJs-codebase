/**
 * What Guess the Output and Quiz keep in localStorage besides progress: per-question spaced-repetition
 * stats (`jslearn:v1:questions`) and the last 100 sessions (`jslearn:v1:history`). Both are
 * normalized on every read and import, like the progress data.
 */
import type { QuestionStat } from "./srs.ts";
import type { GuessMode } from "./types.ts";

export const HISTORY_LIMIT = 100;
export const MODES: readonly GuessMode[] = ["classic", "blitz", "survival", "ordering"];

export interface SessionRecord {
  at: string;
  mode: GuessMode;
  scope: string;
  score: number;
  correct: number;
  total: number;
  bestCombo: number;
  xp: number;
  /** ids of the questions answered wrong, for "retry missed" */
  missed: string[];
}

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v);
const nat = (v: unknown) => (typeof v === "number" && Number.isFinite(v) && v >= 0 ? Math.floor(v) : 0);

export function normalizeStats(raw: unknown): Record<string, QuestionStat> {
  const out: Record<string, QuestionStat> = {};
  if (!isObj(raw)) return out;
  for (const [id, v] of Object.entries(raw)) {
    if (!isObj(v) || !/^(go|qz)-[a-z-]+-\d{3}$/.test(id)) continue;
    const box = Math.min(5, Math.max(1, nat(v.box) || 1)) as QuestionStat["box"];
    out[id] = { seen: nat(v.seen), correct: nat(v.correct), wrong: nat(v.wrong), box, nextDue: nat(v.nextDue) };
  }
  return out;
}

export function normalizeHistory(raw: unknown): SessionRecord[] {
  if (!Array.isArray(raw)) return [];
  const out: SessionRecord[] = [];
  for (const v of raw) {
    if (!isObj(v) || typeof v.at !== "string" || Number.isNaN(Date.parse(v.at))) continue;
    if (!MODES.includes(v.mode as GuessMode)) continue;
    out.push({
      at: v.at,
      mode: v.mode as GuessMode,
      scope: typeof v.scope === "string" ? v.scope.slice(0, 120) : "all",
      score: nat(v.score),
      correct: nat(v.correct),
      total: nat(v.total),
      bestCombo: nat(v.bestCombo),
      xp: nat(v.xp),
      missed: Array.isArray(v.missed) ? v.missed.filter((m): m is string => typeof m === "string").slice(0, 100) : [],
    });
  }
  return out.slice(-HISTORY_LIMIT);
}
