"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { TOPICS } from "../../../content/questions/guess-output/topics";
import { configToQuery, MODE_INFO, newSeed } from "@/lib/guess/config";
import { loadTopics } from "@/lib/guess/bank";
import { eligible, LENGTHS, type SessionConfig } from "@/lib/guess/select";
import { bestKey } from "@/lib/guess/session";
import { useHistory } from "@/lib/guess/store";
import { MODES } from "@/lib/guess/records";
import { TOPIC_IDS, type DifficultyFilter, type GuessMode, type GuessQuestion, type TopicId } from "@/lib/guess/types";
import { useHydrated } from "@/lib/editor/use-hydrated";
import { useProgress } from "@/lib/progress/store";

const DIFFICULTIES: { value: DifficultyFilter; label: string }[] = [
  { value: "mixed", label: "Mixed" },
  { value: 1, label: "Easy" },
  { value: 2, label: "Medium" },
  { value: 3, label: "Hard" },
];

const chip = (on: boolean) =>
  `rounded-full border px-3 py-1 text-sm transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-text ${
    on ? "border-accent bg-accent text-accent-contrast" : "border-border bg-surface text-muted hover:border-accent hover:text-text" // prettier-ignore
  }`;

export function GuessLobby() {
  const router = useRouter();
  const hydrated = useHydrated();
  const [mode, setMode] = useState<GuessMode>("classic");
  const [topics, setTopics] = useState<TopicId[]>([]);
  const [difficulty, setDifficulty] = useState<DifficultyFilter>("mixed");
  const [length, setLength] = useState<number>(10);
  const [pool, setPool] = useState<GuessQuestion[] | null>(null);
  const guess = useProgress((s) => s.guess);
  const sessions = useHistory((s) => s.sessions);

  useEffect(() => {
    let live = true;
    void loadTopics(TOPIC_IDS).then((all) => live && setPool(all));
    return () => {
      live = false;
    };
  }, []);

  const config: SessionConfig = { mode, topics, difficulty, length, seed: "" };
  const available = useMemo(() => (pool ? eligible(pool, config).length : null), [pool, mode, topics, difficulty]); // eslint-disable-line react-hooks/exhaustive-deps
  const perTopic = useMemo(() => {
    const counts: Partial<Record<TopicId, number>> = {};
    if (pool) for (const q of pool) if (mode !== "ordering" || q.tags.includes("order")) counts[q.topic] = (counts[q.topic] ?? 0) + 1; // prettier-ignore
    return counts;
  }, [pool, mode]);
  const openEnded = mode === "blitz" || mode === "survival";
  const round = available === null ? null : openEnded ? available : Math.min(length, available);
  const best = hydrated ? guess.bests[bestKey(config)] : undefined;
  const toggle = (id: TopicId) => setTopics((t) => (t.includes(id) ? t.filter((x) => x !== id) : [...t, id]));

  const start = () => router.push(`/guess/play/?${configToQuery({ ...config, seed: newSeed() })}`);

  return (
    <div className="flex flex-col gap-10">
      <header className="flex flex-col gap-3">
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
          <span className="highlight">Guess the Output</span>
        </h1>
        <p className="max-w-2xl text-muted">
          Read the code, then pick what it prints. Faster answers and longer streaks score more, and every answer is
          explained — with a real run to check it.
        </p>
      </header>

      <section aria-labelledby="mode-heading" className="flex flex-col gap-3">
        <h2 id="mode-heading" className="text-sm font-semibold uppercase tracking-wider text-muted">
          Mode
        </h2>
        <div role="radiogroup" aria-labelledby="mode-heading" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {MODES.map((m) => (
            <button
              key={m}
              type="button"
              role="radio"
              aria-checked={mode === m}
              onClick={() => setMode(m)}
              className={`flex flex-col gap-1 rounded-xl border p-4 text-left transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-text ${
                mode === m ? "border-accent bg-surface shadow-glow" : "border-border bg-surface hover:border-accent"
              }`}
            >
              <span className="flex items-center gap-2 font-semibold">
                <span aria-hidden="true">{MODE_INFO[m].icon}</span>
                {MODE_INFO[m].label}
              </span>
              <span className="text-sm text-muted">{MODE_INFO[m].blurb}</span>
            </button>
          ))}
        </div>
      </section>

      <section aria-labelledby="topic-heading" className="flex flex-col gap-3">
        <h2 id="topic-heading" className="text-sm font-semibold uppercase tracking-wider text-muted">
          Topics
        </h2>
        <div className="flex flex-wrap gap-2" role="group" aria-labelledby="topic-heading">
          <button
            type="button"
            aria-pressed={topics.length === 0}
            onClick={() => setTopics([])}
            className={chip(topics.length === 0)}
          >
            All topics
          </button>
          {TOPICS.map((t) => (
            <button
              key={t.id}
              type="button"
              aria-pressed={topics.includes(t.id)}
              onClick={() => toggle(t.id)}
              disabled={mode === "ordering" && !perTopic[t.id]}
              title={t.blurb}
              className={`${chip(topics.includes(t.id))} disabled:cursor-not-allowed disabled:opacity-40`}
            >
              {t.label}
              {pool && <span className="ml-1.5 font-mono text-xs opacity-70">{perTopic[t.id] ?? 0}</span>}
            </button>
          ))}
        </div>
      </section>

      <div className="grid gap-8 sm:grid-cols-2">
        <section aria-labelledby="diff-heading" className="flex flex-col gap-3">
          <h2 id="diff-heading" className="text-sm font-semibold uppercase tracking-wider text-muted">
            Difficulty
          </h2>
          <div className="flex flex-wrap gap-2" role="group" aria-labelledby="diff-heading">
            {DIFFICULTIES.map((d) => (
              <button
                key={d.label}
                type="button"
                aria-pressed={difficulty === d.value}
                onClick={() => setDifficulty(d.value)}
                className={chip(difficulty === d.value)}
              >
                {d.label}
              </button>
            ))}
          </div>
        </section>
        <section aria-labelledby="len-heading" className="flex flex-col gap-3">
          <h2 id="len-heading" className="text-sm font-semibold uppercase tracking-wider text-muted">
            Questions
          </h2>
          {openEnded ? (
            <p className="text-sm text-muted">
              {mode === "blitz" ? "Runs until the clock does." : "Runs until you lose your last life."}
            </p>
          ) : (
            <div className="flex flex-wrap gap-2" role="group" aria-labelledby="len-heading">
              {LENGTHS.map((n) => (
                <button
                  key={n}
                  type="button"
                  aria-pressed={length === n}
                  onClick={() => setLength(n)}
                  className={chip(length === n)}
                >
                  {n}
                </button>
              ))}
            </div>
          )}
        </section>
      </div>

      <div className="flex flex-wrap items-center gap-4 rounded-xl border border-border bg-surface p-5">
        <button
          type="button"
          onClick={start}
          disabled={!round}
          data-testid="start-round"
          className="rounded-lg bg-accent px-6 py-2.5 font-semibold text-accent-contrast shadow-glow transition hover:brightness-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-text disabled:cursor-not-allowed disabled:opacity-50 disabled:shadow-none" // prettier-ignore
        >
          Start {MODE_INFO[mode].label}
        </button>
        <p className="text-sm text-muted" aria-live="polite">
          {round === null
            ? "Loading questions…"
            : round === 0
              ? "No questions match — try other topics or difficulty."
              : openEnded
                ? `${available} questions in the pool`
                : `${round} questions${round < length ? ` (only ${available} match)` : ""}`}
          {best ? <span className="ml-3 font-mono text-accent-text">Best: {best.toLocaleString()}</span> : null}
        </p>
      </div>

      {hydrated && guess.answered > 0 && (
        <section aria-labelledby="stats-heading" className="flex flex-col gap-3">
          <h2 id="stats-heading" className="text-sm font-semibold uppercase tracking-wider text-muted">
            Your record
          </h2>
          <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              ["Answered", guess.answered],
              ["Accuracy", `${Math.round((guess.correct / guess.answered) * 100)}%`],
              ["Best combo", guess.bestCombo],
              ["Rounds", guess.sessions],
            ].map(([label, value]) => (
              <div key={label} className="rounded-xl border border-border bg-surface p-4">
                <dt className="text-xs text-muted">{label}</dt>
                <dd className="font-mono text-2xl font-semibold">{value}</dd>
              </div>
            ))}
          </dl>
          {sessions.length > 0 && (
            <ul
              className="flex flex-col divide-y divide-border rounded-xl border border-border bg-surface text-sm"
              aria-label="Recent rounds"
            >
              {[...sessions]
                .reverse()
                .slice(0, 5)
                .map((s) => (
                  <li key={s.at} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-2.5">
                    <span className="font-medium">{MODE_INFO[s.mode].label}</span>
                    <span className="font-mono text-accent-text">{s.score.toLocaleString()} pts</span>
                    <span className="text-muted">
                      {s.correct}/{s.total} correct
                    </span>
                    <span className="text-muted">{new Date(s.at).toLocaleDateString()}</span>
                    {s.missed.length > 0 && (
                      <Link
                        href={`/guess/play/?${configToQuery({ mode: "classic", topics: [], difficulty: "mixed", length: 10, seed: newSeed(), ids: s.missed })}`} // prettier-ignore
                        className="ml-auto text-accent-text hover:underline"
                      >
                        Retry {s.missed.length} missed
                      </Link>
                    )}
                  </li>
                ))}
            </ul>
          )}
        </section>
      )}
    </div>
  );
}
