"use client";

import Link from "next/link";
import { useHydrated } from "@/lib/editor/use-hydrated";
import { dateKey } from "@/lib/progress/dates";
import { streakView } from "@/lib/progress/engine";
import { levelProgress } from "@/lib/progress/levels";
import { useProgress } from "@/lib/progress/store";
import { Flame } from "lucide-react";

const pill =
  "hidden items-center gap-2 rounded-full border border-border bg-surface px-3 py-1 font-mono text-xs sm:inline-flex lg:flex lg:w-full lg:justify-between lg:py-1.5";

/** Sidebar summary: streak · level · XP bar. Links to the profile. */
export function XpPill() {
  const hydrated = useHydrated();
  const xp = useProgress((s) => s.profile.xp);
  const streak = useProgress((s) => s.profile.streak);

  if (!hydrated) {
    return (
      <span className={`${pill} text-muted`} aria-hidden="true">
        LV 1 · 0 XP
      </span>
    );
  }
  const { level, into, span } = levelProgress(xp);
  const s = streakView(streak, dateKey(new Date()));
  return (
    <Link
      href="/profile/"
      data-testid="xp-pill"
      className={`${pill} text-muted transition hover:border-accent hover:text-text focus-visible:outline-2 focus-visible:outline-accent-text`}
    >
      <span
        className={`inline-flex items-center gap-0.5 ${s.activeToday ? "text-accent-text" : ""}`}
        title={`${s.days}-day streak`}
      >
        <Flame aria-hidden="true" className="size-3.5" />
        {s.days}
        <span className="sr-only">-day streak,</span>
      </span>
      <span className="text-text">
        LV {level}
        <span className="sr-only">,</span>
      </span>
      <span className="h-1.5 w-12 overflow-hidden rounded-full bg-surface-2 lg:flex-1">
        <span
          className="block h-full rounded-full bg-accent transition-[width] duration-500"
          style={{ width: `${Math.round((into / span) * 100)}%` }}
        />
      </span>
      <span>
        {xp} XP<span className="sr-only">, open profile</span>
      </span>
    </Link>
  );
}
