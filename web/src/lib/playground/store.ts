"use client";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { KEYS, safeSetItem } from "@/lib/progress/storage";
import {
  freeName,
  MAX_FILES,
  normalizeFiles,
  sameContent,
  starter,
  type FileContent,
  type FileKind,
  type ScratchFile,
} from "./files";

interface PlaygroundState {
  files: ScratchFile[];
  activeId: string | null;
  create(kind: FileKind): void;
  /** Opens shared content as a file, reusing an identical one. False when there is no room. */
  open(content: FileContent): boolean;
  select(id: string): void;
  update(id: string, patch: Partial<FileContent>): void;
  remove(id: string): void;
}

const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const first = (): ScratchFile => ({ id: "first", ...starter("js", "untitled") });

export const usePlayground = create<PlaygroundState>()(
  persist(
    (set, get) => {
      const add = (content: FileContent) => {
        const { files } = get();
        if (files.length >= MAX_FILES) return false;
        const file = { id: newId(), ...content, name: freeName(files, content.name) };
        set({ files: [...files, file], activeId: file.id });
        return true;
      };
      return {
        files: [first()],
        activeId: "first",
        create: (kind) => void add(starter(kind, "untitled")),
        open(content) {
          const same = get().files.find((f) => sameContent(f, content));
          if (!same) return add(content);
          set({ activeId: same.id });
          return true;
        },
        select: (activeId) => set({ activeId }),
        update: (id, patch) => set((s) => ({ files: s.files.map((f) => (f.id === id ? { ...f, ...patch } : f)) })),
        remove: (id) =>
          set((s) => {
            const at = s.files.findIndex((f) => f.id === id);
            const files = s.files.filter((f) => f.id !== id);
            if (!files.length) files.push({ ...first(), id: newId() });
            const activeId = s.activeId === id ? files[Math.min(Math.max(at, 0), files.length - 1)].id : s.activeId;
            return { files, activeId };
          }),
      };
    },
    {
      name: KEYS.playground,
      storage: createJSONStorage(() => ({
        getItem: (k) => localStorage.getItem(k),
        setItem: (k, v) => void safeSetItem(k, v),
        removeItem: (k) => localStorage.removeItem(k),
      })),
      partialize: ({ files, activeId }) => ({ files, activeId }),
      merge: (saved, current) => {
        const s = (saved ?? {}) as { files?: unknown; activeId?: unknown };
        const files = normalizeFiles(s.files);
        if (!files.length) return current;
        return { ...current, files, activeId: files.some((f) => f.id === s.activeId) ? (s.activeId as string) : files[0].id }; // prettier-ignore
      },
    },
  ),
);

// files edited in another tab
if (typeof window !== "undefined") {
  window.addEventListener("storage", (e) => {
    if (e.key === KEYS.playground) void usePlayground.persist.rehydrate();
  });
}
