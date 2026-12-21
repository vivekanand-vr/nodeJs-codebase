"use client";
/**
 * The editor dock: what's open in it, its size, and autosaved drafts.
 * Drafts and dock preferences persist under jslearn:v1:* keys.
 */
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import type { Challenge } from "@/lib/content/challenge-types";
import { storageKey } from "@/lib/site";

export interface DockDoc {
  /** stable id → draft key, e.g. "promises/promise-combinators#3" or "challenge:closures/counter" */
  id: string;
  title: string;
  /** shown under the title, e.g. the lesson name */
  context?: string;
  language: "js" | "ts";
  initialCode: string;
  /** `// Output:` comments to diff against */
  expected?: string[];
  challenge?: Challenge;
}

interface DockState {
  open: boolean;
  doc: DockDoc | null;
  height: number;
  fontSize: number;
  openDoc(doc: DockDoc): void;
  setOpen(open: boolean): void;
  setHeight(h: number): void;
  setFontSize(px: number): void;
}

export const useDock = create<DockState>()(
  persist(
    (set) => ({
      open: false,
      doc: null,
      height: 360,
      fontSize: 14,
      openDoc: (doc) => set({ doc, open: true }),
      setOpen: (open) => set({ open }),
      setHeight: (height) => set({ height: Math.round(Math.min(Math.max(height, 200), 900)) }),
      setFontSize: (fontSize) => set({ fontSize: Math.min(Math.max(fontSize, 11), 22) }),
    }),
    {
      name: storageKey("dock"),
      storage: createJSONStorage(() => localStorage),
      partialize: (s) => ({ height: s.height, fontSize: s.fontSize }),
    },
  ),
);

interface DraftState {
  drafts: Record<string, string>;
  save(id: string, code: string): void;
  discard(id: string): void;
}

export const useDrafts = create<DraftState>()(
  persist(
    (set) => ({
      drafts: {},
      save: (id, code) => set((s) => ({ drafts: { ...s.drafts, [id]: code } })),
      discard: (id) =>
        set((s) => {
          const rest = { ...s.drafts };
          delete rest[id];
          return { drafts: rest };
        }),
    }),
    { name: storageKey("drafts"), storage: createJSONStorage(() => localStorage) },
  ),
);

/** In-memory attempt counters (Phase 3 moves challenge progress into the progress store). */
interface AttemptState {
  attempts: Record<string, number>;
  bump(id: string): number;
}
export const useAttempts = create<AttemptState>()((set, get) => ({
  attempts: {},
  bump: (id) => {
    const n = (get().attempts[id] ?? 0) + 1;
    set((s) => ({ attempts: { ...s.attempts, [id]: n } }));
    return n;
  },
}));
