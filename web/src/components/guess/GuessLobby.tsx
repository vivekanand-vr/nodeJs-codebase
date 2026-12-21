"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { TOPICS } from "../../../content/questions/guess-output/topics";
import { configToQuery, MODE_INFO, newSeed } from "@/lib/guess/config";
import { loadTopics } from "@/lib/guess/bank";
import { BLITZ, CLASSIC_SECONDS, ORDERING_EXTRA_SECONDS, SURVIVAL } from "@/lib/guess/scoring";
import { eligible, LENGTHS, type SessionConfig } from "@/lib/guess/select";
import { bestKey } from "@/lib/guess/session";
import { useHistory } from "@/lib/guess/store";
import { MODES } from "@/lib/guess/records";
import { TOPIC_IDS, type DifficultyFilter, type GuessMode, type GuessQuestion, type TopicId } from "@/lib/guess/types";
import { useHydrated } from "@/lib/editor/use-hydrated";
import { useProgress } from "@/lib/progress/store";
import { ArrowRight, Check } from "lucide-react";
import { Icon } from "@/components/ui/Icon";

const DIFFICULTIES: { value: DifficultyFilter; label: string }[] = [
  { value: "mixed", label: "Mixed" },
  { value: 1, label: "Easy" },
  { value: 2, label: "Medium" },
  { value: 3, label: "Hard" },
];

const [MIN_S, MAX_S] = [CLASSIC_SECONDS[1], CLASSIC_SECONDS[3]];
/** One-line rule per mode: shown on its card and as the timer row of the summary. */
const MODE_RULE: Record<GuessMode, string> = {
  classic: `${MIN_S}–${MAX_S} s per question`,
  blitz: `${BLITZ.startSeconds} s clock · +${BLITZ.bonusSeconds} s per correct`,
  survival: `${SURVIVAL.lives} lives · timer shrinks as you go`,
  ordering: `${MIN_S + ORDERING_EXTRA_SECONDS}–${MAX_S + ORDERING_EXTRA_SECONDS} s per question`,
};

const focusRing = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-text";

function Step({ n, title, aside, children }: { n: number; title: string; aside?: ReactNode; children: ReactNode }) {
  const id = `step-${n}`;
  return (
    <section aria-labelledby={id} className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <span
          aria-hidden="true"
          className="grid size-7 place-items-center rounded-full border border-accent font-mono text-sm text-accent-text"
        >
          {n}
        </span>
        <h2 id={id} className="text-lg font-semibold">
          {title}
        </h2>
        {aside && <div className="ml-auto flex items-center gap-3 text-sm text-muted">{aside}</div>}
      </div>
      {children}
    </section>
  );
}

/** A row of mutually exclusive options (difficulty, length). */
function Segmented<T extends string | number>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
}) {
  return (
    <div className="flex flex-col gap-2">
      <span className="text-sm text-muted">{label}</span>
      <div role="radiogroup" aria-label={label} className="flex rounded-lg border border-border bg-surface p-1">
        {options.map((o) => (
          <button
            key={o.label}
            type="button"
            role="radio"
            aria-checked={value === o.value}
            onClick={() => onChange(o.value)}
            className={`flex-1 rounded-md px-3 py-1.5 text-sm font-medium transition ${focusRing} ${
              value === o.value ? "bg-accent text-accent-contrast" : "text-muted hover:text-text"
            }`}
          >
            {o.label}
          </button>
        ))}
      </div>
    </div>
  );
}

export function GuessLobby() {
  const router = useRouter();
  const hydrated = useHydrated();
  const [mode, setMode] = useState<GuessMode>("classic");
  const [selected, setSelected] = useState<TopicId[]>([...TOPIC_IDS]);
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

  const ordering = mode === "ordering";
  const openEnded = mode === "blitz" || mode === "survival";
  const allTopics = ordering || selected.length === TOPIC_IDS.length;
  // an empty topic list means "everything" (and keeps the URL and best-score key short)
  const config: SessionConfig = { mode, topics: allTopics ? [] : selected, difficulty, length, seed: "" };

  const counts = useMemo(() => {
    const out: Partial<Record<TopicId, number>> = {};
    if (pool) for (const q of eligible(pool, { mode, topics: [], difficulty })) out[q.topic] = (out[q.topic] ?? 0) + 1;
    return out;
  }, [pool, mode, difficulty]);
  const available = pool ? eligible(pool, config).length : null;
  const round = available === null ? null : openEnded ? available : Math.min(length, available);
  const best = hydrated ? guess.bests[bestKey(config)] : undefined;

  const toggle = (id: TopicId) => setSelected((t) => (t.includes(id) ? t.filter((x) => x !== id) : [...t, id]));
  const start = () => router.push(`/guess/play/?${configToQuery({ ...config, seed: newSeed() })}`);

  const topicSummary = ordering
    ? "Event loop (ordering)"
    : allTopics
      ? `All ${TOPIC_IDS.length} topics`
      : selected.length === 0
        ? "None selected"
        : selected.length <= 2
          ? selected.map((id) => TOPICS.find((t) => t.id === id)?.label).join(", ")
          : `${selected.length} topics`;
  const status =
    round === null
      ? "Loading questions…"
      : selected.length === 0 && !ordering
        ? "Pick at least one topic."
        : round === 0
          ? "No questions match — widen the topics or difficulty."
          : !openEnded && round < length
            ? `Only ${available} questions match, so the round is shorter.`
            : null;

  return (
    <div className="flex flex-col gap-10">
      <header className="flex flex-col gap-3">
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
          <span className="highlight">Guess the Output</span>
        </h1>
        <p className="max-w-2xl text-muted">
          Read the code, pick what it prints. Faster answers and longer streaks score more, and every answer comes with
          an explanation and a real run to check it.
        </p>
        <p className="font-mono text-xs text-muted">
          {pool ? pool.length : "…"} questions · {TOPIC_IDS.length} topics · every answer verified by running it
        </p>
      </header>

      <div className="grid items-start gap-10 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="flex flex-col gap-10">
          <Step n={1} title="Choose a mode">
            <div role="radiogroup" aria-label="Mode" className="grid gap-3 sm:grid-cols-2">
              {MODES.map((m) => {
                const on = mode === m;
                return (
                  <button
                    key={m}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    onClick={() => setMode(m)}
                    className={`group relative flex gap-4 rounded-xl border p-4 text-left transition ${focusRing} ${
                      on ? "border-accent bg-surface shadow-glow" : "border-border bg-surface hover:border-accent/60"
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className={`grid size-11 shrink-0 place-items-center rounded-lg ${on ? "bg-accent/15 text-accent-text" : "bg-surface-2 text-muted"}`}
                    >
                      <Icon name={MODE_INFO[m].icon} className="size-5" />
                    </span>
                    <span className="flex min-w-0 flex-col gap-1">
                      <span className="font-semibold">{MODE_INFO[m].label}</span>
                      <span className="text-sm text-muted">{MODE_INFO[m].blurb}</span>
                      <span className="mt-1 font-mono text-xs text-accent-text">{MODE_RULE[m]}</span>
                    </span>
                    <span
                      aria-hidden="true"
                      className={`absolute top-3 right-3 grid size-5 place-items-center rounded-full border ${
                        on ? "border-accent bg-accent text-accent-contrast" : "border-border"
                      }`}
                    >
                      {on && <Check className="size-3" strokeWidth={3} />}
                    </span>
                  </button>
                );
              })}
            </div>
          </Step>

          <Step
            n={2}
            title="Pick topics"
            aside={
              !ordering && (
                <>
                  <span aria-live="polite">
                    {selected.length} of {TOPIC_IDS.length}
                  </span>
                  <button
                    type="button"
                    onClick={() => setSelected([...TOPIC_IDS])}
                    disabled={allTopics}
                    className="text-accent-text hover:underline disabled:text-muted disabled:no-underline"
                  >
                    Select all
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelected([])}
                    disabled={selected.length === 0}
                    className="text-accent-text hover:underline disabled:text-muted disabled:no-underline"
                  >
                    Clear
                  </button>
                </>
              )
            }
          >
            {ordering ? (
              <p className="rounded-xl border border-dashed border-border bg-surface px-4 py-3 text-sm text-muted">
                Event Loop Order uses the {available ?? "…"} ordering questions from the event loop topic: sync code,
                microtasks, timers and <code className="font-mono">async</code>/<code className="font-mono">await</code>
                .
              </p>
            ) : (
              <div role="group" aria-label="Topics" className="grid grid-cols-2 gap-2 xl:grid-cols-3">
                {TOPICS.map((t) => {
                  const on = selected.includes(t.id);
                  const n = counts[t.id] ?? 0;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      role="checkbox"
                      aria-checked={on}
                      onClick={() => toggle(t.id)}
                      className={`flex items-start gap-3 rounded-lg border px-3 py-2.5 text-left transition ${focusRing} ${
                        on ? "border-accent/70 bg-surface" : "border-border bg-surface/50 hover:border-accent/50"
                      }`}
                    >
                      <span
                        aria-hidden="true"
                        className={`mt-0.5 grid size-4 shrink-0 place-items-center rounded border text-[10px] ${
                          on ? "border-accent bg-accent text-accent-contrast" : "border-border"
                        }`}
                      >
                        {on && <Check className="size-3" strokeWidth={3} />}
                      </span>
                      <span className="flex min-w-0 flex-1 flex-col">
                        <span className={`text-sm font-medium ${on ? "" : "text-muted"}`}>{t.label}</span>
                        <span className="hidden truncate text-xs text-muted sm:block">{t.blurb}</span>
                      </span>
                      <span className="font-mono text-xs text-muted" aria-label={`${n} questions`}>
                        {pool ? n : ""}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </Step>

          <Step n={3} title="Tune the round">
            <div className="grid gap-6 sm:grid-cols-2">
              <Segmented label="Difficulty" value={difficulty} options={DIFFICULTIES} onChange={setDifficulty} />
              {openEnded ? (
                <div className="flex flex-col gap-2">
                  <span className="text-sm text-muted">Questions</span>
                  <p className="rounded-lg border border-dashed border-border px-3 py-2 text-sm text-muted">
                    {mode === "blitz"
                      ? "As many as you can before the clock runs out."
                      : "Until your last life is gone."}
                  </p>
                </div>
              ) : (
                <Segmented
                  label="Questions"
                  value={length}
                  options={LENGTHS.map((n) => ({ value: n as number, label: String(n) }))}
                  onChange={setLength}
                />
              )}
            </div>
          </Step>
        </div>

        <aside className="flex flex-col gap-6 lg:sticky lg:top-6">
          <section
            aria-labelledby="summary-heading"
            className="flex flex-col gap-4 rounded-2xl border border-accent/40 bg-surface p-5 shadow-glow"
          >
            <h2
              id="summary-heading"
              className="flex items-center gap-2 text-sm font-semibold tracking-wider text-muted uppercase"
            >
              Your round
            </h2>
            <p className="flex items-center gap-3 text-xl font-bold">
              <Icon name={MODE_INFO[mode].icon} className="size-5 text-accent-text" />
              {MODE_INFO[mode].label}
            </p>
            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
              <dt className="text-muted">Topics</dt>
              <dd className="text-right">{topicSummary}</dd>
              <dt className="text-muted">Difficulty</dt>
              <dd className="text-right">{DIFFICULTIES.find((d) => d.value === difficulty)?.label}</dd>
              <dt className="text-muted">Questions</dt>
              <dd className="text-right font-mono">{openEnded ? `up to ${available ?? "…"}` : (round ?? "…")}</dd>
              <dt className="text-muted">Timer</dt>
              <dd className="text-right">{MODE_RULE[mode]}</dd>
              {best ? (
                <>
                  <dt className="text-muted">Your best</dt>
                  <dd className="text-right font-mono text-accent-text">{best.toLocaleString()} pts</dd>
                </>
              ) : null}
            </dl>
            <button
              type="button"
              onClick={start}
              disabled={!round || (!ordering && selected.length === 0)}
              data-testid="start-round"
              className={`rounded-lg bg-accent px-6 py-3 text-base font-semibold text-accent-contrast shadow-glow transition hover:brightness-95 disabled:cursor-not-allowed disabled:opacity-50 disabled:shadow-none ${focusRing}`}
            >
              Start {MODE_INFO[mode].label}
              <ArrowRight aria-hidden="true" className="ml-2 inline size-4" />
            </button>
            <p className="min-h-5 text-center text-xs text-muted" aria-live="polite">
              {status ?? (
                <>
                  Answer with keys <kbd className="font-mono">1</kbd>–<kbd className="font-mono">4</kbd>
                </>
              )}
            </p>
            <p className="border-t border-border pt-3 text-xs leading-relaxed text-muted">
              Speed adds up to +50%. Streaks multiply your points: ×1.5 at 3, ×2 at 5, ×3 at 10.
            </p>
          </section>

          {hydrated && guess.answered > 0 && (
            <section
              aria-labelledby="stats-heading"
              className="flex flex-col gap-3 rounded-2xl border border-border bg-surface p-5"
            >
              <h2 id="stats-heading" className="text-sm font-semibold tracking-wider text-muted uppercase">
                Your record
              </h2>
              <dl className="grid grid-cols-2 gap-x-4 gap-y-3">
                {[
                  ["Answered", guess.answered],
                  ["Accuracy", `${Math.round((guess.correct / guess.answered) * 100)}%`],
                  ["Best combo", guess.bestCombo],
                  ["Rounds", guess.sessions],
                ].map(([label, value]) => (
                  <div key={label}>
                    <dt className="text-xs text-muted">{label}</dt>
                    <dd className="font-mono text-xl font-semibold">{value}</dd>
                  </div>
                ))}
              </dl>
              {sessions.length > 0 && (
                <>
                  <h3 className="mt-2 text-xs font-semibold tracking-wider text-muted uppercase">Recent rounds</h3>
                  <ul aria-label="Recent rounds" className="flex flex-col divide-y divide-border text-sm">
                    {[...sessions]
                      .reverse()
                      .slice(0, 4)
                      .map((s) => (
                        <li key={s.at} className="flex flex-col gap-0.5 py-2">
                          <span className="flex items-baseline justify-between gap-2">
                            <span className="inline-flex items-center gap-1.5 font-medium">
                              <Icon name={MODE_INFO[s.mode].icon} className="size-3.5 text-muted" />
                              {MODE_INFO[s.mode].label}
                            </span>
                            <span className="font-mono text-accent-text">{s.score.toLocaleString()} pts</span>
                          </span>
                          <span className="flex items-baseline justify-between gap-2 text-xs text-muted">
                            <span>
                              {s.correct}/{s.total} correct · {new Date(s.at).toLocaleDateString()}
                            </span>
                            {s.missed.length > 0 && (
                              <Link
                                href={`/guess/play/?${configToQuery({ mode: "classic", topics: [], difficulty: "mixed", length: 10, seed: newSeed(), ids: s.missed })}`} // prettier-ignore
                                className="text-accent-text hover:underline"
                              >
                                Retry {s.missed.length} missed
                              </Link>
                            )}
                          </span>
                        </li>
                      ))}
                  </ul>
                </>
              )}
            </section>
          )}
        </aside>
      </div>

      {/* phones: the summary sits below everything, so keep Start in reach */}
      <div className="sticky bottom-3 z-30 flex items-center gap-3 rounded-xl border border-accent/40 bg-surface/95 p-3 shadow-glow backdrop-blur lg:hidden">
        <span className="min-w-0 flex-1 text-sm">
          <span className="flex items-center gap-1.5 truncate font-semibold">
            <Icon name={MODE_INFO[mode].icon} className="size-4 shrink-0 text-accent-text" />
            {MODE_INFO[mode].label}
          </span>
          <span className="block truncate text-xs text-muted">
            {status ?? `${topicSummary} · ${openEnded ? `up to ${available}` : round} questions`}
          </span>
        </span>
        <button
          type="button"
          onClick={start}
          disabled={!round || (!ordering && selected.length === 0)}
          className={`shrink-0 rounded-lg bg-accent px-5 py-2.5 font-semibold text-accent-contrast transition hover:brightness-95 disabled:cursor-not-allowed disabled:opacity-50 ${focusRing}`}
        >
          Start <ArrowRight aria-hidden="true" className="ml-1 inline size-4" />
        </button>
      </div>
    </div>
  );
}
