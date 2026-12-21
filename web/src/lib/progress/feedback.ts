"use client";
/**
 * Transient feedback from progress effects: toasts for XP, finished lessons and badges, and a
 * celebration modal for level-ups (a modal per badge would interrupt too often — the first
 * snippet run already earns one). Not persisted.
 */
import { create } from "zustand";
import type { Effect } from "./engine.ts";

export interface Toast {
  id: number;
  kind: "xp" | "lesson" | "badge";
  /** badge id, for kind "badge" */
  badge?: string;
  title: string;
  detail?: string;
  amount?: number;
  /** stars earned, for kind "lesson" */
  stars?: number;
  /** last update (ms) — toasts auto-dismiss relative to it */
  at: number;
}

export interface Celebration {
  level: number;
  rank: string;
  rankChanged: boolean;
}

interface FeedbackState {
  toasts: Toast[];
  celebration: Celebration | null;
  /** while true the level-up modal waits (a timed round must not be interrupted) */
  hold: boolean;
  setHold(hold: boolean): void;
  push(effects: Effect[]): void;
  dismiss(id: number): void;
  closeCelebration(): void;
}

let nextId = 1;
const MERGE_MS = 2500;

export const useFeedback = create<FeedbackState>()((set) => ({
  toasts: [],
  celebration: null,
  hold: false,
  setHold: (hold) => set({ hold }),
  push: (effects) =>
    set((s) => {
      const now = Date.now();
      let toasts = [...s.toasts];
      let celebration = s.celebration;
      const xp = effects.filter((e) => e.type === "xp");
      if (xp.length) {
        const amount = xp.reduce((n, e) => n + e.amount, 0);
        const reasons = [...new Set(xp.map((e) => e.reason))];
        const last = toasts.at(-1);
        if (last?.kind === "xp" && now - last.at < MERGE_MS) {
          const merged = [...new Set([...(last.detail?.split(" · ") ?? []), ...reasons])];
          toasts[toasts.length - 1] = { ...last, amount: (last.amount ?? 0) + amount, detail: merged.join(" · "), at: now }; // prettier-ignore
        } else {
          toasts.push({ id: nextId++, kind: "xp", title: "XP", amount, detail: reasons.join(" · "), at: now });
        }
      }
      for (const e of effects) {
        if (e.type === "lesson-complete")
          toasts.push({
            id: nextId++,
            kind: "lesson",
            title: "Lesson complete",
            stars: e.stars,
            at: now,
          });
        if (e.type === "achievement") toasts.push({ id: nextId++, kind: "badge", title: "Badge unlocked", badge: e.id, at: now }); // prettier-ignore
        if (e.type === "level-up")
          celebration = { level: e.level, rank: e.rank, rankChanged: e.rankChanged || !!celebration?.rankChanged };
      }
      toasts = toasts.slice(-5);
      return { toasts, celebration };
    }),
  dismiss: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
  closeCelebration: () => set({ celebration: null }),
}));
