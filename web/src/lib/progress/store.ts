"use client";
/**
 * The progress store. Its data (ProgressData) persists across two keys, jslearn:v1:profile and
 * jslearn:v1:progress, through one split storage adapter; every read goes through
 * `normalize()`. All changes go through `dispatch(event)` → engine `reduce()`.
 */
import { create } from "zustand";
import { persist, type PersistStorage, type StorageValue } from "zustand/middleware";
import { reduce, type LessonReq, type ProgressEvent } from "./engine.ts";
import { cueFor, queue } from "../sound/sound.ts";
import { useFeedback } from "./feedback.ts";
import { emptyProgress, normalize, SCHEMA_VERSION, type ProgressData, type Settings } from "./schema.ts";
import { KEYS, safeSetItem } from "./storage.ts";

export interface ProgressStore extends ProgressData {
  /** what each visited lesson requires (in memory only; the lesson page registers it) */
  reqs: Record<string, LessonReq>;
  register(req: LessonReq): void;
  dispatch(event: ProgressEvent): void;
  setSettings(patch: Partial<Settings>): void;
}

const pick = (s: ProgressData): ProgressData => ({
  profile: s.profile,
  lessons: s.lessons,
  placements: s.placements,
  guess: s.guess,
  quiz: s.quiz,
});

const lastWritten = new Map<string, string>();
function write(key: string, value: unknown) {
  const json = JSON.stringify(value);
  if (lastWritten.get(key) === json) return;
  if (safeSetItem(key, json)) lastWritten.set(key, json);
}
function read(key: string): { state?: Record<string, unknown>; version?: number } | null {
  try {
    const raw = localStorage.getItem(key);
    if (raw) lastWritten.set(key, raw);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

/** One logical state, two storage keys (small profile reads stay cheap; §11.1). */
const splitStorage: PersistStorage<ProgressData> = {
  getItem: () => {
    const profile = read(KEYS.profile);
    const progress = read(KEYS.progress);
    if (!profile && !progress) return null;
    return {
      state: {
        profile: profile?.state,
        lessons: progress?.state?.lessons,
        placements: progress?.state?.placements,
        guess: progress?.state?.guess,
        quiz: progress?.state?.quiz,
      } as unknown as ProgressData,
      version: Math.min(profile?.version ?? SCHEMA_VERSION, progress?.version ?? SCHEMA_VERSION),
    };
  },
  setItem: (_name, { state, version }: StorageValue<ProgressData>) => {
    write(KEYS.profile, { state: state.profile, version });
    write(KEYS.progress, {
      state: { lessons: state.lessons, placements: state.placements, guess: state.guess, quiz: state.quiz },
      version,
    });
  },
  removeItem: () => {
    localStorage.removeItem(KEYS.profile);
    localStorage.removeItem(KEYS.progress);
    lastWritten.clear();
  },
};

export const useProgress = create<ProgressStore>()(
  persist<ProgressStore, [], [], ProgressData>(
    (set, get) => ({
      ...emptyProgress(),
      reqs: {},
      register: (req) => set((s) => ({ reqs: { ...s.reqs, [req.key]: req } })),
      dispatch: (event) => {
        const s = get();
        const { data, effects } = reduce(pick(s), event, {
          req: "lessonKey" in event ? s.reqs[event.lessonKey] : undefined,
        });
        set(data);
        const cue = s.profile.settings.sound ? cueFor(event, effects) : null;
        if (cue) queue(cue);
        if (effects.length) useFeedback.getState().push(effects);
      },
      setSettings: (patch) =>
        set((s) => ({ profile: { ...s.profile, settings: { ...s.profile.settings, ...patch } } })),
    }),
    {
      name: "progress",
      version: SCHEMA_VERSION,
      storage: splitStorage,
      partialize: pick,
      // Schema changes add a step here (and a test in schema.test.ts); normalize() then fills defaults.
      migrate: (persisted) => normalize(persisted),
      merge: (persisted, current): ProgressStore => ({ ...current, ...normalize(persisted) }),
    },
  ),
);

// another tab changed progress → reload it here (§11.3 cross-tab sync)
if (typeof window !== "undefined") {
  window.addEventListener("storage", (e) => {
    if (e.key === null || e.key === KEYS.profile || e.key === KEYS.progress) {
      lastWritten.clear();
      void useProgress.persist.rehydrate();
    }
  });
}
