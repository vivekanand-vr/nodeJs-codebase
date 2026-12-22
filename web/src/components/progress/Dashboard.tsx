"use client";
/** Home-page dashboard for returning learners (§9.1). Hidden until there is some progress. */
import Link from "next/link";
import { useHydrated } from "@/lib/editor/use-hydrated";
import { achievementById } from "@/lib/progress/achievements";
import { dateKey } from "@/lib/progress/dates";
import { streakView } from "@/lib/progress/engine";
import { levelProgress, rankFor } from "@/lib/progress/levels";
import { useProgress } from "@/lib/progress/store";
import { useQuestionStats } from "@/lib/guess/store";
import { moduleLabel } from "@/lib/quiz/labels";
import { reviewDeck } from "@/lib/quiz/review";
import { ProgressBar } from "./CourseProgress";
import { Stars } from "./LessonProgress";
import { Flame, PartyPopper, Snowflake } from "lucide-react";
import { Icon } from "@/components/ui/Icon";
import { StarCount } from "@/components/ui/StarCount";
import { ArrowRight } from "lucide-react";

export interface LessonIndexEntry {
  key: string;
  title: string;
  href: string;
  module: string;
}
export interface TrackIndexEntry {
  id: string;
  number: number;
  title: string;
  lessonKeys: string[];
}

const card = "flex flex-col gap-3 rounded-2xl border border-border bg-surface p-5";

export function Dashboard({ lessons, tracks }: { lessons: LessonIndexEntry[]; tracks: TrackIndexEntry[] }) {
  const hydrated = useHydrated();
  const data = useProgress((s) => s);
  const stats = useQuestionStats((s) => s.stats);
  if (!hydrated) return null;
  const { profile } = data;
  const started = Object.keys(data.lessons).length > 0 || profile.xp > 0;
  if (!started) return null;

  const today = dateKey(new Date());
  const streak = streakView(profile.streak, today);
  const lvl = levelProgress(profile.xp);
  const todayXp = profile.activity[today] ?? 0;
  const goal = profile.settings.dailyGoalXp;

  // continue: the last lesson if unfinished, else the next unfinished one after it
  const lastIdx = lessons.findIndex((l) => l.key === profile.lastLesson);
  const last = lastIdx >= 0 ? lessons[lastIdx] : undefined;
  const lastDone = last && data.lessons[last.key]?.status === "completed";
  const next = lastDone
    ? (lessons.slice(lastIdx + 1).find((l) => data.lessons[l.key]?.status !== "completed") ?? undefined)
    : last;
  const nextProgress = next ? data.lessons[next.key] : undefined;

  const due = reviewDeck(stats).due.length;
  // weakest quiz topics: under 80% over at least 3 answers
  const weak = Object.entries(data.quiz.moduleAnswered)
    .map(([id, n]) => ({ id, n, share: (data.quiz.moduleCorrect[id] ?? 0) / n }))
    .filter((t) => t.n >= 3 && t.share < 0.8)
    .sort((a, b) => a.share - b.share)
    .slice(0, 3);

  const badges = Object.entries(profile.achievements)
    .filter(([id]) => achievementById[id])
    .sort((a, b) => b[1].localeCompare(a[1]))
    .slice(0, 4);

  return (
    <section aria-labelledby="dashboard-h" className="flex flex-col gap-4" data-testid="dashboard">
      <h2 id="dashboard-h" className="text-sm font-semibold tracking-wider text-muted uppercase">
        Your progress
      </h2>
      <div className="grid gap-4 md:grid-cols-3">
        <div className={card}>
          <p className="text-xs text-muted">{lastDone ? "Up next" : "Continue where you left off"}</p>
          {next ? (
            <>
              <p className="text-xs text-muted">{next.module}</p>
              <h3 className="text-lg leading-snug font-semibold">{next.title}</h3>
              {nextProgress && <p className="text-xs text-muted">In progress</p>}
              <Link
                href={next.href}
                className="mt-auto self-start rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-accent-contrast hover:brightness-105 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-text"
              >
                {nextProgress ? "Continue" : "Start"}
                <ArrowRight aria-hidden="true" className="ml-1 inline size-3.5 align-[-2px]" />
              </Link>
            </>
          ) : (
            <p className="text-sm">
              You&apos;ve completed every lesson.{" "}
              <PartyPopper aria-hidden="true" className="inline size-4 text-accent-text" />
            </p>
          )}
        </div>

        <div className={card}>
          <p className="text-xs text-muted">Level</p>
          <div className="flex items-baseline gap-3">
            <span className="font-mono text-4xl font-bold text-accent-text">{lvl.level}</span>
            <span className="text-sm font-medium">{rankFor(lvl.level)}</span>
          </div>
          <ProgressBar value={lvl.into} max={lvl.span} label={`Level ${lvl.level} progress`} />
          <p className="font-mono text-xs text-muted">
            {profile.xp} XP · {lvl.toNext} to level {lvl.level + 1}
          </p>
        </div>

        <div className={`${card} flex-row items-center gap-5`}>
          <GoalRing value={todayXp} goal={goal} />
          <div className="flex flex-col gap-1">
            <p className="text-xs text-muted">Today</p>
            <p className="text-lg font-semibold">
              {todayXp >= goal ? "Goal reached!" : `${goal - todayXp} XP to goal`}
            </p>
            <p className={`flex items-center gap-1 text-sm ${streak.activeToday ? "" : "text-muted"}`}>
              <Flame aria-hidden="true" className="size-4 text-accent-text" />
              {streak.days}-day streak
              {streak.freezes > 0 && (
                <span
                  className="ml-1 inline-flex items-center gap-1 text-xs text-info"
                  title="Each freeze forgives one missed day"
                >
                  · <Snowflake aria-hidden="true" className="size-3.5" /> {streak.freezes}
                </span>
              )}
            </p>
            {streak.atRisk && streak.days > 0 && (
              <p className="text-xs text-accent-text">Learn today to keep it going.</p>
            )}
          </div>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <div className={card}>
          <h3 className="text-sm font-semibold">Review</h3>
          <p className="text-sm text-muted">
            {due ? `${due} ${due === 1 ? "question" : "questions"} due today.` : "Nothing is due today."}
          </p>
          <Link href="/review/" className="text-sm text-accent-text underline">
            Open the review deck
          </Link>
        </div>
        <div className={`${card} md:col-span-2`}>
          <h3 className="text-sm font-semibold">Weak topics</h3>
          {weak.length ? (
            <ul className="flex flex-wrap gap-2">
              {weak.map((t) => (
                <li key={t.id}>
                  <Link
                    href={`/quiz/?modules=${t.id}`}
                    className="inline-block rounded-full border border-border px-3 py-1 text-sm hover:border-accent"
                  >
                    {moduleLabel(t.id)}{" "}
                    <span className="font-mono text-xs text-muted">{Math.round(t.share * 100)}%</span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted">Topics you score under 80% on in quizzes show up here.</p>
          )}
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <div className={`${card} md:col-span-2`}>
          <h3 className="text-sm font-semibold">Tracks</h3>
          <ul className="flex flex-col gap-3">
            {tracks.map((t) => {
              const done = t.lessonKeys.filter((k) => data.lessons[k]?.status === "completed").length;
              const stars = t.lessonKeys.reduce((n, k) => n + (data.lessons[k]?.stars ?? 0), 0);
              return (
                <li key={t.id} className="flex flex-col gap-1.5">
                  <div className="flex justify-between gap-3 text-sm">
                    <span>
                      <span className="mr-2 font-mono text-xs text-muted">{t.number}</span>
                      {t.title}
                    </span>
                    <span className="shrink-0 font-mono text-xs text-muted">
                      {done}/{t.lessonKeys.length}
                      {stars > 0 && <StarCount stars={stars} className="ml-2" />}
                    </span>
                  </div>
                  <ProgressBar value={done} max={t.lessonKeys.length} label={`${t.title} progress`} />
                </li>
              );
            })}
          </ul>
        </div>
        <div className={card}>
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold">Recent badges</h3>
            <Link href="/profile/" className="text-xs text-muted hover:text-accent-text">
              All badges
              <ArrowRight aria-hidden="true" className="ml-1 inline size-3.5 align-[-2px]" />
            </Link>
          </div>
          {badges.length ? (
            <ul className="flex flex-col gap-2">
              {badges.map(([id]) => {
                const a = achievementById[id];
                return (
                  <li key={id} className="flex items-center gap-3">
                    <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-accent/10 text-accent-text">
                      <Icon name={a.icon} className="size-5" />
                    </span>
                    <span className="flex flex-col">
                      <span className="text-sm font-medium">{a.title}</span>
                      <span className="text-xs text-muted">{a.description}</span>
                    </span>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="text-sm text-muted">Run a snippet to earn your first one.</p>
          )}
          {lastDone && last && (
            <p className="mt-auto flex items-center gap-2 border-t border-border pt-3 text-xs text-muted">
              Last finished: {last.title}{" "}
              <Stars stars={data.lessons[last.key]?.stars ?? 0} className="text-accent-text" />
            </p>
          )}
        </div>
      </div>
    </section>
  );
}

function GoalRing({ value, goal }: { value: number; goal: number }) {
  const r = 30;
  const c = 2 * Math.PI * r;
  const pct = Math.min(1, value / goal);
  return (
    <svg
      width="76"
      height="76"
      viewBox="0 0 76 76"
      role="img"
      aria-label={`Daily goal: ${value} of ${goal} XP`}
      className="shrink-0"
    >
      <circle cx="38" cy="38" r={r} fill="none" stroke="var(--surface-2)" strokeWidth="8" />
      <circle
        cx="38"
        cy="38"
        r={r}
        fill="none"
        stroke="var(--accent)"
        strokeWidth="8"
        strokeLinecap="round"
        strokeDasharray={c}
        strokeDashoffset={c * (1 - pct)}
        transform="rotate(-90 38 38)"
        style={{ transition: "stroke-dashoffset 600ms ease" }}
      />
      <text x="38" y="43" textAnchor="middle" className="fill-current font-mono text-[13px] font-bold">
        {value}
      </text>
    </svg>
  );
}
