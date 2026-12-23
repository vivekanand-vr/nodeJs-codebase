"use client";
/** Soft-lock notice on the course map: advice plus a way to skip ahead. Nothing is blocked. */
import { useRouter } from "next/navigation";
import { Lock, LockOpen } from "lucide-react";
import { newSeed } from "@/lib/guess/config";
import { useHydrated } from "@/lib/editor/use-hydrated";
import { useProgress } from "@/lib/progress/store";
import { quizQuery } from "@/lib/quiz/config";
import { isUnlocked, type TrackRef } from "@/lib/quiz/unlock";

export function TrackLock({
  track,
  all,
  modules,
  after,
}: {
  track: TrackRef;
  all: TrackRef[];
  modules: string[];
  after: string;
}) {
  // prettier-ignore
  const router = useRouter();
  const hydrated = useHydrated();
  const lessons = useProgress((s) => s.lessons);
  const placements = useProgress((s) => s.placements);
  if (!hydrated || !track.prereqs.length) return null;

  if (isUnlocked(track, all, { lessons, placements }))
    return placements[track.id]?.passed ? (
      <p className="inline-flex items-center gap-1.5 text-sm text-success">
        <LockOpen aria-hidden="true" className="size-4" /> Unlocked by placement quiz
      </p>
    ) : null;

  // the quiz covers the tracks you would be skipping
  const skip = () =>
    router.push(`/quiz/play/?${quizQuery({ mode: "exam", modules, difficulty: "mixed", length: 10, timer: 0, seed: newSeed(), placement: track.id })}`); // prettier-ignore

  return (
    <p className="flex flex-wrap items-center gap-2 text-sm text-muted" data-testid="track-lock">
      <Lock aria-hidden="true" className="size-4 text-accent-text" />
      Recommended after {after}.
      <button type="button" onClick={skip} className="text-accent-text underline">
        Skip ahead with a placement quiz
      </button>
    </p>
  );
}
