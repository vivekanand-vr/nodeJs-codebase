"use client";

import Link from "next/link";
import { useState } from "react";
import { TOPICS } from "../../../content/questions/guess-output/topics";
import { renderInline } from "@/components/lesson/inline";
import { configToQuery, MODE_INFO, newSeed } from "@/lib/guess/config";
import { accuracy, totalXp, type SessionState } from "@/lib/guess/session";
import { CodeView } from "./CodeView";
import { Trophy } from "lucide-react";
import { Icon } from "@/components/ui/Icon";

const topicLabel = Object.fromEntries(TOPICS.map((t) => [t.id, t.label]));
const END_TEXT = {
  completed: "Round complete",
  lives: "Out of lives",
  time: "Time's up",
  quit: "Round ended early",
} as const;

const btn =
  "inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-sm font-medium transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-text";

export function GuessResults({
  session,
  previousBest,
  recorded,
}: {
  session: SessionState;
  /** the best score before this round; null when it does not count toward one */
  previousBest: number | null;
  /** false when the round was left before any answer */
  recorded: boolean;
}) {
  const { config, answers } = session;
  const [copied, setCopied] = useState(false);
  const pct = Math.round(accuracy(session) * 100);
  const missed = answers.filter((a) => !a.correct);
  const byTopic = Object.entries(
    answers.reduce<Record<string, { correct: number; total: number }>>((acc, a) => {
      const t = (acc[a.topic] ??= { correct: 0, total: 0 });
      t.total += 1;
      if (a.correct) t.correct += 1;
      return acc;
    }, {}),
  ).sort((a, b) => a[1].correct / a[1].total - b[1].correct / b[1].total);
  const isBest = previousBest !== null && session.score > previousBest && session.score > 0;
  const avg = answers.length ? answers.reduce((n, a) => n + a.elapsedMs, 0) / answers.length / 1000 : 0;

  const shareText = `Guess the Output · ${MODE_INFO[config.mode].label}: ${session.score} pts, ${session.correct}/${answers.length} correct, best combo ${session.bestCombo}`; // prettier-ignore
  const replay = `/guess/play/?${configToQuery({ ...config, ids: undefined, seed: newSeed() })}`;
  const retry = `/guess/play/?${configToQuery({ mode: "classic", topics: [], difficulty: "mixed", length: 10, seed: newSeed(), ids: missed.map((m) => m.id) })}`; // prettier-ignore

  return (
    <div className="flex flex-col gap-8" data-testid="results">
      <header className="flex flex-col gap-2">
        <p className="inline-flex items-center gap-1.5 font-mono text-sm text-accent-text">
          <Icon name={MODE_INFO[config.mode].icon} className="size-4" />
          {MODE_INFO[config.mode].label} · {END_TEXT[session.endReason ?? "completed"]}
        </p>
        <h1 className="text-3xl font-bold tracking-tight">
          <span className="highlight" data-testid="final-score">
            {session.score.toLocaleString()} points
          </span>
        </h1>
        {isBest && (
          <p role="status" className="inline-flex items-center gap-2 font-semibold text-success">
            <Trophy aria-hidden="true" className="size-5" /> New personal best
            {previousBest ? ` — beat ${previousBest.toLocaleString()}` : "!"}
          </p>
        )}
        {!recorded && <p className="text-muted">No answers were given, so nothing was recorded.</p>}
      </header>

      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        {[
          ["Correct", `${session.correct}/${answers.length}`],
          ["Accuracy", `${pct}%`],
          ["Best combo", session.bestCombo],
          ["XP earned", `+${totalXp(session)}`],
          ["Avg. time", `${avg.toFixed(1)}s`],
        ].map(([label, value]) => (
          <div key={label} className="rounded-xl border border-border bg-surface p-4">
            <dt className="text-xs text-muted">{label}</dt>
            <dd className="font-mono text-2xl font-semibold">{value}</dd>
          </div>
        ))}
      </dl>

      <div className="flex flex-wrap gap-3">
        <Link href={replay} className={`${btn} bg-accent text-accent-contrast shadow-glow hover:brightness-95`}>
          Play again
        </Link>
        {missed.length > 0 && (
          <Link href={retry} className={`${btn} border border-border bg-surface hover:border-accent`}>
            Retry {missed.length} missed
          </Link>
        )}
        <Link href="/guess/" className={`${btn} border border-border bg-surface hover:border-accent`}>
          Change settings
        </Link>
        <button
          type="button"
          onClick={() => {
            void navigator.clipboard?.writeText(shareText).then(() => setCopied(true));
          }}
          className={`${btn} border border-border bg-surface text-muted hover:text-text`}
        >
          {copied ? "Copied!" : "Copy result"}
        </button>
      </div>

      {byTopic.length > 1 && (
        <section aria-labelledby="by-topic" className="flex flex-col gap-3">
          <h2 id="by-topic" className="text-lg font-semibold">
            By topic
          </h2>
          <ul className="flex flex-col gap-2">
            {byTopic.map(([topic, t]) => (
              <li key={topic} className="grid grid-cols-[10rem_1fr_3rem] items-center gap-3 text-sm">
                <span className="truncate">{topicLabel[topic] ?? topic}</span>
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
              const q = session.queue.find((i) => i.q.id === a.id)!.q;
              return (
                <li key={a.id} className="flex flex-col gap-3 rounded-xl border border-border bg-surface-2 p-4">
                  <CodeView code={q.code} />
                  <dl className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <dt className="text-xs text-danger">
                        {a.chosen === null ? "You ran out of time" : "Your answer"}
                      </dt>
                      <dd className="font-mono text-sm whitespace-pre-wrap">{a.chosen ?? "—"}</dd>
                    </div>
                    <div>
                      <dt className="text-xs text-success">Correct output</dt>
                      <dd className="font-mono text-sm whitespace-pre-wrap">{q.answer}</dd>
                    </div>
                  </dl>
                  <p className="text-sm text-muted">{renderInline(q.explanation)}</p>
                </li>
              );
            })}
          </ol>
        </section>
      )}
    </div>
  );
}
