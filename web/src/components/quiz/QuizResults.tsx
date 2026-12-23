"use client";

import Link from "next/link";
import { useState } from "react";
import { Trophy } from "lucide-react";
import { renderInline } from "@/components/lesson/inline";
import { Icon } from "@/components/ui/Icon";
import { newSeed } from "@/lib/guess/config";
import { QUIZ_MODE_INFO, quizQuery, retryHref } from "@/lib/quiz/config";
import { PLACEMENT_PASS } from "@/lib/quiz/select";
import { quizXp, type QuizState } from "@/lib/quiz/session";
import { moduleLabel } from "@/lib/quiz/labels";
import { QuestionView } from "./QuestionView";

const END_TEXT = { completed: "Quiz complete", lives: "Out of lives", quit: "Quiz ended early" } as const;
const btn =
  "inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-sm font-medium transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-text";
const secondary = `${btn} border border-border bg-surface hover:border-accent`;

export function QuizResults({
  session,
  previousBest,
  seconds,
}: {
  session: QuizState;
  /** the best score before this round; null when it does not count toward one */
  previousBest: number | null;
  seconds: number;
}) {
  const { config, answers } = session;
  const [copied, setCopied] = useState(false);
  const missed = answers.filter((a) => !a.correct);
  const pct = answers.length ? Math.round((session.correct / answers.length) * 100) : 0;
  const isBest = previousBest !== null && session.score > previousBest && session.score > 0;
  const passed =
    config.placement && session.endReason === "completed" && session.correct / answers.length >= PLACEMENT_PASS;
  const byModule = Object.entries(
    answers.reduce<Record<string, { correct: number; total: number }>>((acc, a) => {
      const m = (acc[a.module] ??= { correct: 0, total: 0 });
      m.total += 1;
      if (a.correct) m.correct += 1;
      return acc;
    }, {}),
  ).sort((a, b) => a[1].correct / a[1].total - b[1].correct / b[1].total);

  const title = config.placement ? "Placement quiz" : `Quiz · ${QUIZ_MODE_INFO[config.mode].label}`;
  const shareText = `${title}: ${session.correct}/${answers.length} correct (${pct}%), ${session.score} pts`;
  const replay = `/quiz/play/?${quizQuery({ ...config, ids: undefined, seed: newSeed() })}`;

  return (
    <div className="flex flex-col gap-8" data-testid="results">
      <header className="flex flex-col gap-2">
        <p className="inline-flex items-center gap-1.5 font-mono text-sm text-accent-text">
          <Icon name={config.placement ? "Rocket" : QUIZ_MODE_INFO[config.mode].icon} className="size-4" />
          {title} · {END_TEXT[session.endReason ?? "completed"]}
        </p>
        <h1 className="text-3xl font-bold tracking-tight">
          <span className="highlight" data-testid="final-score">
            {session.correct} of {answers.length} correct
          </span>
        </h1>
        {config.placement && (
          <p role="status" className={`font-semibold ${passed ? "text-success" : "text-muted"}`}>
            {passed
              ? "Passed — the track is unlocked."
              : "Not passed yet. You need 8 of 10; every lesson stays open either way."}
          </p>
        )}
        {isBest && (
          <p role="status" className="inline-flex items-center gap-2 font-semibold text-success">
            <Trophy aria-hidden="true" className="size-5" /> New personal best
            {previousBest ? ` — beat ${previousBest.toLocaleString()} points` : "!"}
          </p>
        )}
        {!answers.length && <p className="text-muted">No answers were given, so nothing was recorded.</p>}
      </header>

      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        {[
          ["Score", session.score.toLocaleString()],
          ["Accuracy", `${pct}%`],
          ["Best streak", session.bestCombo],
          ["XP earned", `+${quizXp(session)}`],
          ["Time taken", `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`],
        ].map(([label, value]) => (
          <div key={label} className="rounded-xl border border-border bg-surface p-4">
            <dt className="text-xs text-muted">{label}</dt>
            <dd className="font-mono text-2xl font-semibold">{value}</dd>
          </div>
        ))}
      </dl>

      <div className="flex flex-wrap gap-3">
        <Link href={replay} className={`${btn} bg-accent text-accent-contrast shadow-glow hover:brightness-95`}>
          {config.ids ? "Again" : "New round"}
        </Link>
        {missed.length > 0 && (
          <Link
            href={retryHref(
              missed.map((m) => m.id),
              newSeed(),
            )}
            className={secondary}
          >
            Retry {missed.length} missed
          </Link>
        )}
        <Link href={config.placement ? "/learn/" : "/quiz/"} className={secondary}>
          {config.placement ? "Course map" : "Change settings"}
        </Link>
        <button
          type="button"
          onClick={() => void navigator.clipboard?.writeText(shareText).then(() => setCopied(true))}
          className={`${secondary} text-muted`}
        >
          {copied ? "Copied!" : "Share result"}
        </button>
      </div>

      {byModule.some(([m]) => m) && (
        <section aria-labelledby="by-topic" className="flex flex-col gap-3">
          <h2 id="by-topic" className="text-lg font-semibold">
            By topic
          </h2>
          <ul className="flex flex-col gap-2">
            {byModule.map(([m, t]) => (
              <li key={m} className="grid grid-cols-[minmax(0,14rem)_1fr_3rem] items-center gap-3 text-sm">
                <span className="truncate">{moduleLabel(m)}</span>
                <span className="h-2 overflow-hidden rounded-full bg-surface-2" aria-hidden="true">
                  <span className="block h-full bg-success" style={{ width: `${(t.correct / t.total) * 100}%` }} />
                </span>
                <span className="text-right font-mono text-muted">
                  {t.correct}/{t.total}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {missed.length > 0 && (
        <section aria-labelledby="missed" className="flex flex-col gap-5">
          <h2 id="missed" className="text-lg font-semibold">
            Review what you missed
          </h2>
          <ol className="flex flex-col gap-6">
            {missed.map((a) => {
              const item = session.queue.find((i) => i.q.id === a.id)!;
              return (
                <li key={a.id} className="flex flex-col gap-3 rounded-xl border border-border bg-surface-2 p-4">
                  {a.response === null && <p className="text-xs text-danger">You ran out of time</p>}
                  <QuestionView item={item} response={a.response ?? []} onChange={noop} onSubmit={noop} reveal />
                  <p className="text-sm text-muted">{renderInline(item.q.explanation)}</p>
                  {item.q.lesson && (
                    <Link href={`/learn/${item.q.lesson}/`} className="self-start text-sm text-accent-text underline">
                      Learn more
                    </Link>
                  )}
                </li>
              );
            })}
          </ol>
        </section>
      )}
    </div>
  );
}

function noop() {}
