"use client";

import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AlarmClock, CircleCheck, CircleX, Heart, HeartCrack } from "lucide-react";
import Link from "next/link";
import { renderInline } from "@/components/lesson/inline";
import { Icon } from "@/components/ui/Icon";
import { loadTopics } from "@/lib/guess/bank";
import { newSeed } from "@/lib/guess/config";
import { useQuestionStats } from "@/lib/guess/store";
import { TOPIC_IDS } from "@/lib/guess/types";
import { useFeedback } from "@/lib/progress/feedback";
import { useProgress } from "@/lib/progress/store";
import { loadQuiz } from "@/lib/quiz/bank";
import { parseQuizConfig, QUIZ_MODE_INFO } from "@/lib/quiz/config";
import { fromGuess } from "@/lib/quiz/from-guess";
import { buildQueue } from "@/lib/quiz/select";
import { answerQuiz, limitMs, quitQuiz, quizBestKey, startQuiz, type QuizAnswer, type QuizState } from "@/lib/quiz/session"; // prettier-ignore
import { QuestionView } from "./QuestionView";
import { QuizResults } from "./QuizResults";

type Phase = "loading" | "question" | "feedback" | "results";

const btn =
  "inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-sm font-medium transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-text";

export function QuizPlay() {
  const query = useSearchParams().toString();
  const [fallbackSeed] = useState(newSeed);
  const config = useMemo(() => parseQuizConfig(new URLSearchParams(query), fallbackSeed), [query, fallbackSeed]);

  const [session, setSession] = useState<QuizState | null>(null);
  const [phase, setPhase] = useState<Phase>("loading");
  const [response, setResponse] = useState<number[]>([]);
  const [last, setLast] = useState<QuizAnswer | null>(null);
  const [elapsed, setElapsed] = useState(0);
  const [result, setResult] = useState<{ previousBest: number | null; seconds: number }>({ previousBest: null, seconds: 0 }); // prettier-ignore
  const startedAt = useRef(0);
  const roundStart = useRef(0);
  const finished = useRef(false);
  const submitRef = useRef<(r: number[] | null) => void>(() => {});
  const nextRef = useRef<() => void>(() => {});
  const nextButton = useRef<HTMLButtonElement>(null);
  const dispatch = useProgress((s) => s.dispatch);

  /* ── load the questions and start the round ── */
  useEffect(() => {
    let live = true;
    const needsGuess = config.ids?.some((id) => id.startsWith("go-"));
    void Promise.all([loadQuiz(), needsGuess ? loadTopics(TOPIC_IDS) : []]).then(([quiz, guess]) => {
      if (!live) return;
      const pool = [...quiz, ...guess.map(fromGuess)];
      const s = startQuiz(config, buildQueue(pool, config, useQuestionStats.getState().stats));
      finished.current = false;
      startedAt.current = roundStart.current = performance.now();
      setElapsed(0);
      setResponse([]);
      setLast(null);
      setSession(s);
      setPhase(s.endReason ? "results" : "question");
    });
    return () => {
      live = false;
    };
  }, [config]);

  /** XP, totals and the review deck for one answer. */
  const record = useCallback(
    (a: QuizAnswer) => {
      dispatch({ type: "quiz-answer", module: a.module, correct: a.correct, points: a.points, combo: a.combo });
      useQuestionStats.getState().record(a.id, a.correct);
    },
    [dispatch],
  );

  const finish = useCallback(
    (s: QuizState) => {
      if (finished.current) return;
      finished.current = true;
      const seconds = (performance.now() - roundStart.current) / 1000;
      const key = quizBestKey(s.config);
      const previousBest = key ? (useProgress.getState().quiz.bests[key] ?? 0) : null;
      setResult({ previousBest, seconds });
      if (!s.answers.length) return;
      // Exam mode keeps everything quiet until now, XP toasts included
      if (s.config.mode === "exam") s.answers.forEach(record);
      dispatch({ type: "quiz-finish", bestKey: key, score: s.score, correct: s.correct, total: s.answers.length });
      if (s.config.placement && s.endReason === "completed")
        dispatch({ type: "placement", trackId: s.config.placement, score: s.correct, total: s.answers.length });
    },
    [dispatch, record],
  );

  const advance = useCallback((s: QuizState) => {
    setResponse([]);
    setLast(null);
    setElapsed(0);
    startedAt.current = performance.now();
    setPhase(s.endReason ? "results" : "question");
  }, []);

  const submit = useCallback(
    (picked: number[] | null) => {
      if (phase !== "question" || !session) return;
      const { state, record: answer } = answerQuiz(session, picked, performance.now() - startedAt.current);
      setSession(state);
      if (state.config.mode === "exam") {
        if (state.endReason) finish(state);
        advance(state);
        return;
      }
      setResponse(answer.response ?? []);
      setLast(answer);
      setPhase("feedback");
      record(answer);
      if (state.endReason) finish(state);
    },
    [phase, session, advance, finish, record],
  );

  const next = useCallback(() => {
    if (session) advance(session);
  }, [session, advance]);

  useEffect(() => {
    submitRef.current = submit;
    nextRef.current = next;
  });

  /* ── the clock ── */
  useEffect(() => {
    if (phase !== "question" || !session) return;
    const limit = limitMs(session.config, session.queue[session.index]);
    if (!limit) return;
    const id = window.setInterval(() => {
      const e = performance.now() - startedAt.current;
      setElapsed(e);
      if (e >= limit) submitRef.current(null);
    }, 100);
    return () => window.clearInterval(id);
  }, [phase, session]);

  const playing = phase === "question" || phase === "feedback";
  useEffect(() => {
    useFeedback.getState().setHold(playing);
    return () => useFeedback.getState().setHold(false);
  }, [playing]);

  /* ── keys: 1–5 pick an option, N moves on ── */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (e.ctrlKey || e.metaKey || e.altKey || t?.closest("input, textarea, select, [contenteditable], .monaco-editor")) return; // prettier-ignore
      if (phase === "question" && /^[1-9]$/.test(e.key)) {
        const item = session?.queue[session.index];
        if (!item || item.q.kind === "line" || item.q.kind === "match") return;
        const value = item.order[Number(e.key) - 1];
        if (value === undefined) return;
        if (item.q.kind === "multi")
          setResponse((r) => (r.includes(value) ? r.filter((v) => v !== value) : [...r, value])); // prettier-ignore
        else submitRef.current([value]);
      } else if (phase === "feedback" && e.key.toLowerCase() === "n") nextRef.current();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [phase, session]);

  useEffect(() => {
    if (phase === "feedback") nextButton.current?.focus();
  }, [phase]);

  if (phase === "loading" || !session) return <p className="text-muted">Loading quiz…</p>;

  if (!session.queue.length)
    return (
      <p className="text-muted">
        No questions match these settings.{" "}
        <Link href="/quiz/" className="text-accent-text underline">
          Change them
        </Link>
      </p>
    );

  if (phase === "results")
    return <QuizResults session={session} previousBest={result.previousBest} seconds={result.seconds} />;

  const feedback = phase === "feedback";
  const item = session.queue[feedback ? session.index - 1 : session.index];
  const { mode, placement } = session.config;
  const limit = limitMs(session.config, item);
  const left = limit && !feedback ? Math.max(0, limit - elapsed) : null;
  const number = feedback ? session.index : session.index + 1;

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm">
        <span className="inline-flex items-center gap-1.5 font-semibold">
          <Icon name={placement ? "Rocket" : QUIZ_MODE_INFO[mode].icon} className="size-4 text-accent-text" />
          {placement ? "Placement quiz" : QUIZ_MODE_INFO[mode].label}
        </span>
        <span className="font-mono text-muted" aria-label="Question number">
          {mode === "survival" ? `Question ${number}` : `Question ${number} / ${session.queue.length}`}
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
        {mode !== "exam" && (
          <span className="ml-auto font-mono" data-testid="score">
            {session.score.toLocaleString()} pts
          </span>
        )}
        <button
          type="button"
          onClick={() => {
            const s = quitQuiz(session);
            setSession(s);
            finish(s);
            setPhase("results");
          }}
          className={`text-muted underline-offset-2 hover:text-text hover:underline ${mode === "exam" ? "ml-auto" : ""}`}
        >
          End quiz
        </button>
      </div>

      {limit > 0 && (
        <div className="flex items-center gap-3">
          <div
            role="progressbar"
            aria-label="Time left for this question"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(((left ?? 0) / limit) * 100)}
            className="h-2 flex-1 overflow-hidden rounded-full bg-surface-2"
          >
            <div
              className={`h-full ${left !== null && left < 5000 ? "bg-danger" : "bg-accent"}`}
              style={{ width: `${((left ?? 0) / limit) * 100}%` }}
            />
          </div>
          <span className="w-14 text-right font-mono text-lg tabular-nums" data-testid="timer">
            {left === null ? "" : `${Math.ceil(left / 1000)}s`}
          </span>
        </div>
      )}

      <QuestionView
        key={item.q.id}
        item={item}
        response={response}
        onChange={setResponse}
        onSubmit={submit}
        reveal={feedback}
      />

      {feedback && last && (
        <section
          role="status"
          aria-label="Answer feedback"
          data-testid="feedback"
          className={`flex flex-col gap-3 rounded-xl border p-5 ${last.correct ? "border-success/60" : "border-danger/60"}`}
        >
          <p className="text-lg font-semibold">
            {last.correct ? (
              <span className="inline-flex items-center gap-2 text-success">
                <CircleCheck aria-hidden="true" className="size-5" /> Correct{" "}
                <span className="font-mono text-base">+{last.points} pts</span>
              </span>
            ) : last.response === null ? (
              <span className="inline-flex items-center gap-2 text-danger">
                <AlarmClock aria-hidden="true" className="size-5" /> Time&apos;s up
              </span>
            ) : (
              <span className="inline-flex items-center gap-2 text-danger">
                <CircleX aria-hidden="true" className="size-5" /> Not quite
              </span>
            )}
          </p>
          <p className="text-muted">{renderInline(item.q.explanation)}</p>
          <div className="flex flex-wrap items-center gap-3">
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
        </section>
      )}
    </div>
  );
}
