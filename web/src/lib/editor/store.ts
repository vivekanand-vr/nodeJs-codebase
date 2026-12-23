"use client";
/**
 * The editor dock: what's open in it, its size, and autosaved drafts.
 * Drafts and dock preferences persist under jslearn:v1:* keys.
 */
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import type { Challenge } from "@/lib/content/challenge-types";
import { safeSetItem } from "@/lib/progress/storage";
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
  /** runs on the simulated Node runtime */
  node?: boolean;
  /** a page: runs in the preview iframe, with HTML and CSS panes */
  dom?: boolean;
  /** progress tracking: the lesson this belongs to, and (for snippets) the snippet's id */
  lessonKey?: string;
  snippetId?: string;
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

/** Cap on stored drafts (§11.1): the oldest are dropped first. */
export const MAX_DRAFTS = 200;

interface DraftState {
  drafts: Record<string, string>;
  save(id: string, code: string): void;
  discard(id: string): void;
}

export const useDrafts = create<DraftState>()(
  persist(
    (set) => ({
      drafts: {},
      // least-recently-saved first: re-inserting moves a draft to the end; keep the newest MAX_DRAFTS
      save: (id, code) =>
        set((s) => {
          const rest = { ...s.drafts };
          delete rest[id];
          const entries = Object.entries({ ...rest, [id]: code });
          return { drafts: Object.fromEntries(entries.slice(-MAX_DRAFTS)) };
        }),
      discard: (id) =>
        set((s) => {
          const rest = { ...s.drafts };
          delete rest[id];
          return { drafts: rest };
        }),
    }),
    {
      name: storageKey("drafts"),
      storage: createJSONStorage(() => ({
        getItem: (k) => localStorage.getItem(k),
        setItem: (k, v) => void safeSetItem(k, v),
        removeItem: (k) => localStorage.removeItem(k),
      })),
    },
  ),
);

// drafts edited in another tab
if (typeof window !== "undefined") {
  window.addEventListener("storage", (e) => {
    if (e.key === storageKey("drafts")) void useDrafts.persist.rehydrate();
  });
}
