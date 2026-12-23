"use client";
/** Lesson-page progress: registers what the lesson requires, tracks reading, shows status. */
import { useEffect, useRef } from "react";
import { useHydrated } from "@/lib/editor/use-hydrated";
import { requirements, XP, type LessonReq } from "@/lib/progress/engine";
import { useProgress } from "@/lib/progress/store";
import { Check as CheckIcon, Star } from "lucide-react";

/** Tells the store what this lesson asks for and records the visit. Renders nothing. */
export function LessonTracker({ req }: { req: LessonReq }) {
  const register = useProgress((s) => s.register);
  const dispatch = useProgress((s) => s.dispatch);
  const json = JSON.stringify(req);
  useEffect(() => {
    register(JSON.parse(json) as LessonReq);
    dispatch({ type: "visit", lessonKey: (JSON.parse(json) as LessonReq).key });
  }, [json, register, dispatch]);
  return null;
}

/** Counts the lesson as read once this marker (at the end of the lesson) scrolls into view. */
export function ReadMarker({ lessonKey }: { lessonKey: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const read = useProgress((s) => !!s.lessons[lessonKey]?.read);
  const dispatch = useProgress((s) => s.dispatch);
  const hydrated = useHydrated();
  useEffect(() => {
    const el = ref.current;
    if (!hydrated || read || !el) return;
    const io = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) {
        io.disconnect();
        dispatch({ type: "read", lessonKey });
      }
    });
    io.observe(el);
    return () => io.disconnect();
  }, [hydrated, read, lessonKey, dispatch]);
  return <div ref={ref} data-testid="read-marker" aria-hidden="true" className="h-px" />;
}

export function Stars({ stars, className = "" }: { stars: number; className?: string }) {
  return (
    <span role="img" className={`inline-flex items-center gap-0.5 ${className}`} aria-label={`${stars} of 3 stars`}>
      {[0, 1, 2].map((i) => (
        <Star key={i} aria-hidden="true" className={`size-[1.1em] ${i < stars ? "fill-current" : "opacity-30"}`} />
      ))}
    </span>
  );
}

/** Header chip: stars + "Completed" / "In progress". */
export function LessonStatus({ lessonKey }: { lessonKey: string }) {
  const hydrated = useHydrated();
  const lesson = useProgress((s) => s.lessons[lessonKey]);
  if (!hydrated || !lesson) return null;
  const done = lesson.status === "completed";
  return (
    <span
      data-testid="lesson-status"
      className={`inline-flex items-center gap-2 rounded-full px-2.5 py-0.5 font-mono text-xs ${
        done ? "bg-accent text-accent-contrast" : "border border-border bg-surface-2 text-muted"
      }`}
    >
      {done ? (
        <>
          <Stars stars={lesson.stars} /> Completed
        </>
      ) : (
        "In progress"
      )}
    </span>
  );
}

/** What's left to complete the lesson and earn each star. */
export function LessonChecklist({ req }: { req: LessonReq }) {
  const hydrated = useHydrated();
  const lesson = useProgress((s) => s.lessons[req.key]);
  const r = requirements(hydrated ? lesson : undefined, req);
  const done = hydrated && lesson?.status === "completed";
  const items = [
    { ok: r.read, label: "Read to the end of the lesson", xp: XP.read },
    ...(req.hasRunnable ? [{ ok: r.ran, label: "Run at least one snippet" }] : []),
    ...(req.miniCheck?.length ? [{ ok: r.checked, label: "Answer the mini-check" }] : []),
    ...(r.requiredTotal
      ? [{ ok: r.requiredPassed === r.requiredTotal, label: `Pass the easy & medium challenges (${r.requiredPassed}/${r.requiredTotal})` }] // prettier-ignore
      : []),
  ];
  const starItems = req.challenges.length
    ? [
        { ok: done, label: "Complete the lesson", stars: 1 },
        { ok: done && r.allPassed, label: "Pass every challenge, hard ones too", stars: 2 },
        { ok: done && r.allPassed && r.noSolutions, label: "…without opening a solution", stars: 3 },
      ]
    : [];
  return (
    <section
      aria-labelledby="lesson-progress-h"
      data-testid="lesson-checklist"
      className={`flex flex-col gap-4 rounded-2xl border p-5 ${done ? "border-accent shadow-glow" : "border-border"} bg-surface`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="lesson-progress-h" className="text-lg font-semibold">
          {done ? "Lesson complete" : "Complete this lesson"}
        </h2>
        {done && lesson && <Stars stars={lesson.stars} className="text-lg text-accent-text" />}
      </div>
      <ul className="flex flex-col gap-2 text-sm">
        {items.map((item) => (
          <Check key={item.label} ok={item.ok}>
            {item.label}
          </Check>
        ))}
      </ul>
      {starItems.length > 0 && (
        <ul className="flex flex-col gap-1.5 border-t border-border pt-3 text-sm">
          {starItems.map((item) => (
            <li key={item.label} className={`flex items-center gap-3 ${item.ok ? "" : "text-muted"}`}>
              <Stars stars={item.stars} className={item.ok ? "text-accent-text" : ""} />
              {item.label}
            </li>
          ))}
        </ul>
      )}
      <p className="text-xs text-muted">
        +{XP.lessonComplete} XP for completing, +{XP.threeStarBonus} more for 3 stars.
      </p>
    </section>
  );
}

function Check({ ok, children }: { ok: boolean; children: React.ReactNode }) {
  return (
    <li className={`flex items-center gap-2.5 ${ok ? "" : "text-muted"}`}>
      <span
        aria-hidden="true"
        className={`grid size-5 shrink-0 place-items-center rounded-full border text-[11px] ${
          ok ? "border-success bg-success/15 text-success" : "border-border"
        }`}
      >
        {ok && <CheckIcon className="size-3" strokeWidth={3} />}
      </span>
      {children}
      <span className="sr-only">{ok ? " — done" : " — not yet"}</span>
    </li>
  );
}
