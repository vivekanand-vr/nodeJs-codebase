/** Soft locking (§9.2): a track is "locked" only as advice; every lesson stays open. */
import type { ProgressData } from "../progress/schema.ts";

export interface TrackRef {
  id: string;
  prereqs: string[];
  lessonKeys: string[];
}

export function isUnlocked(track: TrackRef, all: TrackRef[], data: Pick<ProgressData, "lessons" | "placements">) {
  if (!track.prereqs.length || data.placements[track.id]?.passed) return true;
  // already working in it: nothing to lock
  if (track.lessonKeys.some((k) => data.lessons[k]?.status === "completed")) return true;
  return track.prereqs.every((id) => {
    const before = all.find((t) => t.id === id);
    return !before || data.placements[id]?.passed || before.lessonKeys.every((k) => data.lessons[k]?.status === "completed"); // prettier-ignore
  });
}
