"use client";

import { useEffect, useRef } from "react";
import { achievementById } from "@/lib/progress/achievements";
import { useFeedback, type Toast } from "@/lib/progress/feedback";
import { useProgress } from "@/lib/progress/store";
import { GraduationCap, X } from "lucide-react";
import { Icon } from "@/components/ui/Icon";
import { Stars } from "./LessonProgress";
import { ArrowRight } from "lucide-react";

const TOAST_MS = { xp: 2600, lesson: 4000, badge: 5000 } as const;
const CONFETTI = ["var(--accent)", "var(--success)", "var(--info)", "var(--danger)"];

/** Toasts (top right), the level-up modal, and the profile's reduce-motion setting. */
export function FeedbackLayer() {
  const toasts = useFeedback((s) => s.toasts);
  const reduceMotion = useProgress((s) => s.profile.settings.reducedMotion);

  useEffect(() => {
    if (reduceMotion) document.documentElement.dataset.motion = "reduce";
    else delete document.documentElement.dataset.motion;
  }, [reduceMotion]);

  return (
    <>
      <ol
        aria-live="polite"
        aria-label="Notifications"
        className="pointer-events-none fixed top-20 right-4 z-50 lg:top-6 flex w-72 flex-col gap-2"
      >
        {toasts.map((t) => (
          <ToastItem key={t.id} toast={t} />
        ))}
      </ol>
      <LevelUpDialog />
    </>
  );
}

function ToastItem({ toast }: { toast: Toast }) {
  const dismiss = useFeedback((s) => s.dismiss);
  useEffect(() => {
    const timer = setTimeout(() => dismiss(toast.id), TOAST_MS[toast.kind]);
    return () => clearTimeout(timer);
  }, [toast.id, toast.at, toast.kind, dismiss]);

  const badge = toast.badge ? achievementById[toast.badge] : undefined;
  return (
    <li
      key={toast.at}
      className={`toast-in pointer-events-auto flex items-center gap-3 rounded-xl border bg-surface px-3 py-2 shadow-lg ${
        toast.kind === "xp" ? "border-border" : "border-accent shadow-glow"
      }`}
    >
      {toast.kind === "xp" && (
        <>
          <span className="font-mono text-lg font-bold text-accent-text">+{toast.amount}</span>
          <span className="flex min-w-0 flex-col">
            <span className="text-sm font-semibold">XP</span>
            <span className="truncate text-xs text-muted">{toast.detail}</span>
          </span>
        </>
      )}
      {toast.kind === "lesson" && (
        <>
          <GraduationCap aria-hidden="true" className="size-6 shrink-0 text-accent-text" />
          <span className="flex flex-col">
            <span className="text-sm font-semibold">{toast.title}</span>
            <Stars stars={toast.stars ?? 0} className="text-xs" />
          </span>
        </>
      )}
      {badge && (
        <>
          <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-accent/15 text-accent-text">
            <Icon name={badge.icon} className="size-5" />
          </span>
          <span className="flex min-w-0 flex-col">
            <span className="text-xs text-accent-text">Badge unlocked</span>
            <span className="text-sm font-semibold">{badge.title}</span>
            <span className="text-xs text-muted">{badge.description}</span>
          </span>
        </>
      )}
      <button
        type="button"
        onClick={() => dismiss(toast.id)}
        aria-label="Dismiss"
        className="ml-auto self-start text-xs text-muted hover:text-text"
      >
        <X aria-hidden="true" className="size-3.5" />
      </button>
    </li>
  );
}

function LevelUpDialog() {
  const celebration = useFeedback((s) => s.celebration);
  const close = useFeedback((s) => s.closeCelebration);
  const ref = useRef<HTMLDialogElement>(null);

  const hold = useFeedback((s) => s.hold);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    const show = !!celebration && !hold;
    if (show && !dialog.open) dialog.showModal?.();
    if (!show && dialog.open) dialog.close();
  }, [celebration, hold]);

  return (
    <dialog
      ref={ref}
      onClose={close}
      aria-labelledby="levelup-title"
      className="celebration m-auto w-[min(92vw,380px)] overflow-hidden rounded-2xl border border-accent bg-surface p-0 text-text shadow-glow"
    >
      {celebration && (
        <div className="relative flex flex-col items-center gap-3 px-6 pt-8 pb-6 text-center">
          <div aria-hidden="true" className="confetti pointer-events-none absolute inset-0">
            {Array.from({ length: 28 }, (_, i) => (
              <i
                key={i}
                style={
                  {
                    left: `${(i * 37) % 100}%`,
                    background: CONFETTI[i % CONFETTI.length],
                    animationDelay: `${(i % 7) * 60}ms`,
                    "--dx": `${((i * 53) % 120) - 60}px`,
                  } as React.CSSProperties
                }
              />
            ))}
          </div>
          <p className="font-mono text-xs tracking-[0.2em] text-muted uppercase">Level up</p>
          <p
            className="level-pop grid size-24 place-items-center rounded-full bg-accent font-mono text-4xl font-bold text-accent-contrast shadow-glow"
            aria-hidden="true"
          >
            {celebration.level}
          </p>
          <h2 id="levelup-title" className="text-xl font-bold">
            You reached level {celebration.level}!
          </h2>
          <p className="text-sm text-muted">
            {celebration.rankChanged ? (
              <>
                New rank: <span className="font-semibold text-accent-text">{celebration.rank}</span>
              </>
            ) : (
              <>Rank: {celebration.rank}</>
            )}
          </p>
          <button
            type="button"
            autoFocus
            onClick={close}
            className="mt-2 rounded-lg bg-accent px-5 py-2 font-semibold text-accent-contrast hover:brightness-105 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-text"
          >
            Keep going
            <ArrowRight aria-hidden="true" className="ml-1 inline size-3.5 align-[-2px]" />
          </button>
        </div>
      )}
    </dialog>
  );
}
