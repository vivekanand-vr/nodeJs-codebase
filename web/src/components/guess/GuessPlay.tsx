"use client";

import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { renderInline } from "@/components/lesson/inline";
import { ConsoleLines, ErrorBox } from "@/components/sandbox/RunOutput";
import { loadTopics } from "@/lib/guess/bank";
import { MODE_INFO, newSeed, parseConfig } from "@/lib/guess/config";
import { comboMultiplier } from "@/lib/guess/scoring";
import { buildQueue } from "@/lib/guess/select";
import {
  answer,
  bestKey,
  deadlineMs,
  quit,
  startSession,
  type AnswerRecord,
  type SessionState,
} from "@/lib/guess/session";
import { useHistory, useQuestionStats } from "@/lib/guess/store";
import { TOPIC_IDS } from "@/lib/guess/types";
import { useFeedback } from "@/lib/progress/feedback";
import { useProgress } from "@/lib/progress/store";
import { useRun } from "@/lib/sandbox/use-run";
import { CodeView } from "./CodeView";
import { GuessResults } from "./GuessResults";
import { AlarmClock, CircleCheck, CircleX, Heart, HeartCrack, Play } from "lucide-react";
import { Icon } from "@/components/ui/Icon";

type Phase = "loading" | "question" | "feedback" | "results";

const FEEDBACK_MS = { blitz: 1100 } as const;
const btn =
  "inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-sm font-medium transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-text disabled:opacity-50";

export function GuessPlay() {
  const query = useSearchParams().toString();
  const [fallbackSeed] = useState(newSeed);
  const config = useMemo(() => parseConfig(new URLSearchParams(query), fallbackSeed), [query, fallbackSeed]);

  const [session, setSession] = useState<SessionState | null>(null);
  const [phase, setPhase] = useState<Phase>("loading");
  const [last, setLast] = useState<AnswerRecord | null>(null);
  const [elapsed, setElapsed] = useState(0);
  const [result, setResult] = useState<{ previousBest: number | null; recorded: boolean } | null>(null);
  // the latest handlers, for timers and key listeners that outlive a render
  const nextRef = useRef<() => void>(() => {});
  const submitRef = useRef<(choice: string | null) => void>(() => {});
  const startedAt = useRef(0);
  const finished = useRef(false);
  const autoNext = useRef<number | undefined>(undefined);
  const nextButton = useRef<HTMLButtonElement>(null);
  const dispatch = useProgress((s) => s.dispatch);
  const { state: runState, run, reset: resetRun } = useRun();

  /* ── load the questions and start the round ── */
  useEffect(() => {
    let live = true;
    const topics = config.ids || !config.topics.length ? TOPIC_IDS : config.topics;
    void loadTopics(topics).then((pool) => {
      if (!live) return;
      const s = startSession(config, buildQueue(pool, config, useQuestionStats.getState().stats));
      finished.current = false;
      startedAt.current = performance.now();
      setElapsed(0);
      setLast(null);
      setResult(null);
      setSession(s);
      setPhase(s.endReason ? "results" : "question");
    });
    return () => {
      live = false;
      window.clearTimeout(autoNext.current);
    };
  }, [config]);

  /* ── finish: record the round once ── */
  const finish = useCallback(
    (s: SessionState) => {
      if (finished.current) return;
      finished.current = true;
      if (!s.answers.length) {
        setResult({ previousBest: null, recorded: false });
        return;
      }
      const key = s.config.ids ? "" : bestKey(s.config); // "retry missed" rounds set no records
      const previousBest = key ? (useProgress.getState().guess.bests[key] ?? 0) : null;
      dispatch({ type: "guess-finish", bestKey: key, score: s.score, correct: s.correct, total: s.answers.length });
      useHistory.getState().add({
        at: new Date().toISOString(),
        mode: s.config.mode,
        scope: s.config.topics.length ? [...s.config.topics].sort().join("+") : "all",
        score: s.score,
        correct: s.correct,
        total: s.answers.length,
        bestCombo: s.bestCombo,
        xp: s.answers.reduce((n, a) => n + a.xp, 0),
        missed: s.answers.filter((a) => !a.correct).map((a) => a.id),
      });
      setResult({ previousBest, recorded: true });
    },
    [dispatch],
  );

  /* ── answering ── */
  const next = useCallback(() => {
    window.clearTimeout(autoNext.current);
    if (!session) return;
    if (session.endReason) {
      setPhase("results");
      return;
    }
    resetRun();
    startedAt.current = performance.now();
    setElapsed(0);
    setLast(null);
    setPhase("question");
  }, [session, resetRun]);

  const submit = useCallback(
    (choice: string | null) => {
      if (phase !== "question" || !session) return;
      const { state, record } = answer(session, choice, performance.now() - startedAt.current);
      setSession(state);
      setLast(record);
      setPhase("feedback");
      dispatch({
        type: "guess-answer",
        topic: record.topic,
        correct: record.correct,
        points: record.points,
        combo: record.combo,
        remainingMs: record.remainingMs,
      });
      useQuestionStats.getState().record(record.id, record.correct);
      if (state.endReason) finish(state);
      else if (state.config.mode === "blitz") autoNext.current = window.setTimeout(() => nextRef.current(), FEEDBACK_MS.blitz); // prettier-ignore
    },
    [phase, session, dispatch, finish],
  );

  useEffect(() => {
    nextRef.current = next;
    submitRef.current = submit;
  });

  /* ── the clock ── */
  useEffect(() => {
    if (phase !== "question" || !session) return;
    const limit = deadlineMs(session);
    const id = window.setInterval(() => {
      const e = performance.now() - startedAt.current;
      setElapsed(e);
      if (e >= limit) submitRef.current(null);
    }, 100);
    return () => window.clearInterval(id);
  }, [phase, session]);

  // a level-up modal would stop the clock's player mid-question: show it once the round is over
  const playing = phase === "question" || phase === "feedback";
  useEffect(() => {
    useFeedback.getState().setHold(playing);
    return () => useFeedback.getState().setHold(false);
  }, [playing]);

  /* ── keys: 1–4 pick an option, N moves on ── */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (e.ctrlKey || e.metaKey || e.altKey || t?.closest("input, textarea, select, [contenteditable], .monaco-editor")) return; // prettier-ignore
      if (phase === "question" && /^[1-4]$/.test(e.key)) {
        const option = session?.queue[session.index]?.options[Number(e.key) - 1];
        if (option) submitRef.current(option);
      } else if (phase === "feedback" && e.key.toLowerCase() === "n") nextRef.current();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [phase, session]);

  // move focus to "Next" so Enter continues
  useEffect(() => {
    if (phase === "feedback" && config.mode !== "blitz") nextButton.current?.focus();
  }, [phase, config.mode]);

  if (phase === "loading" || !session) return <p className="text-muted">Loading round…</p>;

  if (phase === "results")
    return <GuessResults session={session} previousBest={result?.previousBest ?? null} recorded={result?.recorded ?? true} />; // prettier-ignore

  /* ── the question ── */
  const feedback = phase === "feedback";
  const item = session.queue[feedback ? session.index - 1 : session.index];
  const { q } = item;
  const mode = session.config.mode;
  const deadline = feedback ? 0 : deadlineMs(session);
  const left = feedback ? null : Math.max(0, deadline - elapsed);
  // the number shown: this question's time, or on Blitz the shared clock (which keeps showing while answered)
  const shown = mode === "blitz" ? (left ?? session.clockMs) : left;
  const share = mode === "blitz" ? Math.min(1, (shown ?? 0) / 90_000) : feedback ? 0 : (left ?? 0) / deadline;
  const urgent = shown !== null && shown < 5000;
  const multiplier = comboMultiplier(session.combo);
  const answeredCount = session.answers.length;

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm">
        <span className="inline-flex items-center gap-1.5 font-semibold">
          <Icon name={MODE_INFO[mode].icon} className="size-4 text-accent-text" />
          {MODE_INFO[mode].label}
        </span>
        <span className="font-mono text-muted" aria-label="Question number">
          {mode === "classic" || mode === "ordering"
            ? `Question ${Math.min(answeredCount + (feedback ? 0 : 1), session.queue.length)} / ${session.queue.length}`
            : `Question ${answeredCount + (feedback ? 0 : 1)}`}
        </span>
        {mode === "survival" && (
          <span aria-label={`${session.lives} lives left`} role="img" className="inline-flex gap-0.5 text-danger">
            {[0, 1, 2].map((i) =>
              i < session.lives ? (
                <Heart key={i} aria-hidden="true" className="size-4 fill-current" />
              ) : (
                <HeartCrack key={i} aria-hidden="true" className="size-4 opacity-40" />
              ),
            )}
          </span>
        )}
        <span className="ml-auto font-mono" data-testid="score">
          {session.score.toLocaleString()} pts
        </span>
        <span
          className={`rounded-full border px-2.5 py-0.5 font-mono text-xs ${
            session.combo >= 3 ? "border-accent bg-accent text-accent-contrast" : "border-border text-muted"
          }`}
          title="Correct answers in a row — ×1.5 at 3, ×2 at 5, ×3 at 10"
        >
          combo {session.combo}
          {multiplier > 1 && ` · ×${multiplier}`}
        </span>
        <button
          type="button"
          onClick={() => {
            const s = quit(session);
            setSession(s);
            finish(s);
            setPhase("results");
          }}
          className="text-muted underline-offset-2 hover:text-text hover:underline"
        >
          End round
        </button>
      </div>

      <div className="flex items-center gap-3">
        <div
          role="progressbar"
          aria-label={mode === "blitz" ? "Blitz clock" : "Time left for this question"}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(share * 100)}
          className="h-2 flex-1 overflow-hidden rounded-full bg-surface-2"
        >
          <div className={`h-full ${urgent ? "bg-danger" : "bg-accent"}`} style={{ width: `${share * 100}%` }} />
        </div>
        <span
          className={`w-14 text-right font-mono text-lg tabular-nums ${urgent ? "text-danger" : ""}`}
          data-testid="timer"
        >
          {shown === null ? "" : `${Math.ceil(shown / 1000)}s`}
        </span>
      </div>

      <h1 className="text-xl font-semibold">What does this print?</h1>
      <CodeView code={q.code} />

      <div role="group" aria-label="Answer options" className="grid gap-3 sm:grid-cols-2">
        {item.options.map((option, i) => {
          const status = !feedback ? "idle" : option === q.answer ? "correct" : option === last?.chosen ? "wrong" : "idle"; // prettier-ignore
          return (
            <button
              key={option}
              type="button"
              disabled={feedback}
              onClick={() => submit(option)}
              aria-keyshortcuts={String(i + 1)}
              data-status={status}
              className={`flex items-start gap-3 rounded-xl border p-4 text-left transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-text ${
                status === "correct"
                  ? "border-success bg-success/10"
                  : status === "wrong"
                    ? "border-danger bg-danger/10"
                    : feedback
                      ? "border-border bg-surface text-muted"
                      : "border-border bg-surface hover:border-accent hover:shadow-glow"
              }`}
            >
              <kbd className="mt-0.5 grid size-6 shrink-0 place-items-center rounded border border-border bg-surface-2 font-mono text-xs text-muted">
                {i + 1}
              </kbd>
              <pre className="min-w-0 flex-1 font-mono text-sm break-words whitespace-pre-wrap">{option}</pre>
              {status !== "idle" &&
                (status === "correct" ? (
                  <CircleCheck aria-hidden="true" className="size-5 shrink-0 text-success" />
                ) : (
                  <CircleX aria-hidden="true" className="size-5 shrink-0 text-danger" />
                ))}
              {status !== "idle" && (
                <span className="sr-only">{status === "correct" ? "Correct answer" : "Your answer, wrong"}</span>
              )}
            </button>
          );
        })}
      </div>

      {feedback && last && (
        <section
          role="status"
          aria-label="Answer feedback"
          data-testid="feedback"
          className={`flex flex-col gap-3 rounded-xl border p-5 ${last.correct ? "border-success/60" : "border-danger/60"}`}
        >
          <p className="text-lg font-semibold">
            {last.correct ? (
              <span className="inline-flex flex-wrap items-center gap-2 text-success">
                <CircleCheck aria-hidden="true" className="size-5" /> Correct{" "}
                <span className="font-mono text-base">+{last.points} pts</span>
                {last.combo >= 3 && (
                  <span className="ml-2 text-sm text-accent-text">×{comboMultiplier(last.combo)} combo</span>
                )}
              </span>
            ) : last.chosen === null ? (
              <span className="inline-flex items-center gap-2 text-danger">
                <AlarmClock aria-hidden="true" className="size-5" /> Time&apos;s up
              </span>
            ) : (
              <span className="inline-flex items-center gap-2 text-danger">
                <CircleX aria-hidden="true" className="size-5" /> Not quite
              </span>
            )}
          </p>
          {mode !== "blitz" && <p className="text-muted">{renderInline(q.explanation)}</p>}
          {mode === "survival" && !last.correct && session.lives > 0 && (
            <p className="text-sm text-danger">
              {session.lives} {session.lives === 1 ? "life" : "lives"} left
            </p>
          )}
          {mode !== "blitz" && (
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => void run({ code: q.code, language: "js" })}
                disabled={runState.phase === "running"}
                className={`${btn} border border-border bg-surface hover:border-accent`}
              >
                <Play aria-hidden="true" className="size-3.5 fill-current" /> Run it
              </button>
              <button
                ref={nextButton}
                type="button"
                onClick={next}
                data-testid="next"
                className={`${btn} bg-accent text-accent-contrast shadow-glow hover:brightness-95`}
              >
                {session.endReason ? "See results" : "Next"} <kbd className="font-mono text-xs opacity-70">N</kbd>
              </button>
            </div>
          )}
          {mode === "blitz" && session.endReason && (
            <button type="button" onClick={next} className={`${btn} self-start bg-accent text-accent-contrast`}>
              See results
            </button>
          )}
          {runState.phase !== "idle" && mode !== "blitz" && (
            <div className="overflow-hidden rounded-lg border border-border bg-surface">
              <ConsoleLines lines={runState.lines} phase={runState.phase} />
              {runState.error && <ErrorBox error={runState.error} />}
            </div>
          )}
        </section>
      )}

      {!feedback && (
        <p className="text-xs text-muted">
          Press <kbd className="font-mono">1</kbd>–<kbd className="font-mono">4</kbd> to answer.
        </p>
      )}
    </div>
  );
}
