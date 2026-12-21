"use client";
/**
 * Spaced-repetition stats per question (`jslearn:v1:questions`) and the last 100 rounds
 * (`jslearn:v1:history`). XP, badges and personal bests live in the progress store; these two
 * hold the bulkier per-question and per-session records.
 */
import { create } from "zustand";
import { persist, type PersistStorage } from "zustand/middleware";
import { KEYS, safeSetItem } from "../progress/storage.ts";
import { HISTORY_LIMIT, normalizeHistory, normalizeStats, type SessionRecord } from "./records.ts";
import { updateStat, type QuestionStat } from "./srs.ts";

const VERSION = 1;

function jsonStorage<T>(key: string): PersistStorage<T> {
  return {
    getItem: () => {
      try {
        const raw = localStorage.getItem(key);
        return raw ? JSON.parse(raw) : null;
      } catch {
        return null;
      }
    },
    setItem: (_name, value) => void safeSetItem(key, JSON.stringify(value)),
    removeItem: () => localStorage.removeItem(key),
  };
}

interface StatsState {
  stats: Record<string, QuestionStat>;
  /** record an answer for the spaced-repetition deck */
  record(id: string, correct: boolean, now?: number): void;
}

export const useQuestionStats = create<StatsState>()(
  persist(
    (set) => ({
      stats: {},
      record: (id, correct, now = Date.now()) =>
        set((s) => ({ stats: { ...s.stats, [id]: updateStat(s.stats[id], correct, now) } })),
    }),
    {
      name: "questions",
      version: VERSION,
      storage: jsonStorage<Pick<StatsState, "stats">>(KEYS.questions),
      partialize: (s) => ({ stats: s.stats }),
      merge: (persisted, current) => ({
        ...current,
        stats: normalizeStats((persisted as { stats?: unknown } | undefined)?.stats),
      }),
    },
  ),
);

interface HistoryState {
  sessions: SessionRecord[];
  add(record: SessionRecord): void;
}

export const useHistory = create<HistoryState>()(
  persist(
    (set) => ({
      sessions: [],
      add: (record) => set((s) => ({ sessions: [...s.sessions, record].slice(-HISTORY_LIMIT) })),
    }),
    {
      name: "history",
      version: VERSION,
      storage: jsonStorage<Pick<HistoryState, "sessions">>(KEYS.history),
      partialize: (s) => ({ sessions: s.sessions }),
      merge: (persisted, current) => ({
        ...current,
        sessions: normalizeHistory((persisted as { sessions?: unknown } | undefined)?.sessions),
      }),
    },
  ),
);

// another tab (or an import) changed them → reload here
if (typeof window !== "undefined") {
  window.addEventListener("storage", (e) => {
    if (e.key === null || e.key === KEYS.questions) void useQuestionStats.persist.rehydrate();
    if (e.key === null || e.key === KEYS.history) void useHistory.persist.rehydrate();
  });
}
