"use client";
/** Progress overlays for the course map and module pages (rendered only after hydration). */
import { useHydrated } from "@/lib/editor/use-hydrated";
import { useProgress } from "@/lib/progress/store";
import { Stars } from "./LessonProgress";
import { Check } from "lucide-react";
import { StarCount } from "@/components/ui/StarCount";

export function useCompletion(keys: string[]) {
  const hydrated = useHydrated();
  const lessons = useProgress((s) => s.lessons);
  if (!hydrated) return null;
  let completed = 0;
  let started = 0;
  let stars = 0;
  for (const k of keys) {
    const l = lessons[k];
    if (!l) continue;
    started++;
    if (l.status === "completed") {
      completed++;
      stars += l.stars;
    }
  }
  return { completed, started, stars, total: keys.length };
}

export function ProgressBar({ value, max, label }: { value: number; max: number; label: string }) {
  const pct = max ? Math.round((value / max) * 100) : 0;
  return (
    <span
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={value}
      className="block h-1.5 w-full overflow-hidden rounded-full bg-surface-2"
    >
      <span
        className="block h-full rounded-full bg-accent transition-[width] duration-500"
        style={{ width: `${pct}%` }}
      />
    </span>
  );
}

/** Module card footer on the course map: "3/7 lessons · ★ 8". */
export function ModuleProgress({ lessonKeys, title }: { lessonKeys: string[]; title: string }) {
  const c = useCompletion(lessonKeys);
  if (!c || c.started === 0) return null;
  return (
    <span className="mt-auto flex flex-col gap-1.5 pt-1" data-testid="module-progress">
      <ProgressBar
        value={c.completed}
        max={c.total}
        label={`${title}: ${c.completed} of ${c.total} lessons complete`}
      />
      <span className="flex justify-between font-mono text-[11px] text-muted">
        <span className="inline-flex items-center gap-1">
          {c.completed === c.total ? (
            <>
              <Check aria-hidden="true" className="size-3" /> complete
            </>
          ) : (
            `${c.completed}/${c.total} lessons`
          )}
        </span>
        {c.stars > 0 && <StarCount stars={c.stars} />}
      </span>
    </span>
  );
}

/** Track header summary on the course map. */
export function TrackProgress({ lessonKeys, title }: { lessonKeys: string[]; title: string }) {
  const c = useCompletion(lessonKeys);
  if (!c || c.started === 0) return null;
  return (
    <div className="flex max-w-md items-center gap-3">
      <ProgressBar
        value={c.completed}
        max={c.total}
        label={`${title}: ${c.completed} of ${c.total} lessons complete`}
      />
      <span className="shrink-0 font-mono text-xs text-muted">
        {c.completed}/{c.total}
      </span>
    </div>
  );
}

/** Lesson row badge on the module page. */
export function LessonBadge({ lessonKey }: { lessonKey: string }) {
  const hydrated = useHydrated();
  const lesson = useProgress((s) => s.lessons[lessonKey]);
  if (!hydrated || !lesson) return null;
  return lesson.status === "completed" ? (
    <Stars stars={lesson.stars} className="shrink-0 text-accent-text" />
  ) : (
    <span className="shrink-0 rounded-full border border-border px-2 py-0.5 font-mono text-[11px] text-muted">
      In progress
    </span>
  );
}
