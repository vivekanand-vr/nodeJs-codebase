"use client";
/** Quiz set-up (§9.5): step 1 picks the scope, step 2 the settings. */
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { ListFilter, Play, RotateCcw } from "lucide-react";
import Link from "next/link";
import { Icon } from "@/components/ui/Icon";
import { focusRing, Segmented, Step } from "@/components/ui/Setup";
import { newSeed } from "@/lib/guess/config";
import { useQuestionStats } from "@/lib/guess/store";
import { useHydrated } from "@/lib/editor/use-hydrated";
import { useProgress } from "@/lib/progress/store";
import { loadQuiz } from "@/lib/quiz/bank";
import { QUIZ_MODE_INFO, quizQuery } from "@/lib/quiz/config";
import { reviewDeck } from "@/lib/quiz/review";
import { eligible, type QuizConfig } from "@/lib/quiz/select";
import { quizBestKey } from "@/lib/quiz/session";
import { moduleTitle, TopicPicker, type ScopeTrack } from "./TopicPicker";
import { moduleOf, QUIZ_LENGTHS, QUIZ_MODES, QUIZ_TIMERS, type QuizMode, type QuizQuestion } from "@/lib/quiz/types";

export function QuizLobby({ tracks }: { tracks: ScopeTrack[] }) {
  const router = useRouter();
  const params = useSearchParams();
  const hydrated = useHydrated();
  // an empty selection means everything; `?modules=a,b` preselects (weak-topic links)
  const [selected, setSelected] = useState<string[]>(() => {
    const known = new Set(tracks.flatMap((t) => t.modules.map((m) => m.id)));
    return (params.get("modules") ?? "").split(",").filter((m) => known.has(m));
  });
  const [mode, setMode] = useState<QuizMode>("classic");
  const [difficulty, setDifficulty] = useState<QuizConfig["difficulty"]>("mixed");
  const [length, setLength] = useState<number>(10);
  const [timer, setTimer] = useState<number>(30);
  const [pool, setPool] = useState<QuizQuestion[] | null>(null);
  const [picking, setPicking] = useState(false);
  const quiz = useProgress((s) => s.quiz);
  const stats = useQuestionStats((s) => s.stats);

  useEffect(() => {
    let live = true;
    void loadQuiz().then((all) => live && setPool(all));
    return () => {
      live = false;
    };
  }, []);

  const config: QuizConfig = { mode, modules: selected, difficulty, length, timer, seed: "" };
  const available = pool ? eligible(pool, config).length : null;
  const best = hydrated ? quiz.bests[quizBestKey(config)] : undefined;
  const due = hydrated ? reviewDeck(stats).due.length : 0;
  const countOf = (ids: string[]) => {
    const want = new Set(ids);
    return pool ? eligible(pool, { modules: [], difficulty }).filter((q) => want.has(moduleOf(q))).length : null;
  };

  const toggle = (ids: string[]) =>
    setSelected((s) => (ids.every((i) => s.includes(i)) ? s.filter((x) => !ids.includes(x)) : [...new Set([...s, ...ids])])); // prettier-ignore

  // what the selection adds up to, naming topics while there are few enough to read
  const chosen = tracks.flatMap((t) => t.modules).filter((m) => selected.includes(m.id));
  const scope = !chosen.length
    ? "Everything"
    : chosen.length <= 3
      ? chosen.map((m) => moduleTitle(m.title)).join(", ")
      : `${chosen.length} topics`;
  const matching = available === null ? "loading…" : `${available} questions match`;

  return (
    <div>
      <div className="grid items-start gap-x-8 gap-y-6 lg:grid-cols-[minmax(0,1fr)_22rem] lg:grid-rows-[auto_1fr]">
        <div className="flex flex-col gap-6">
          <header className="flex flex-col gap-3">
            <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
              <span className="highlight">Quiz</span>
            </h1>
            <p className="max-w-2xl text-muted">
              Test a whole track, a few topics or everything at once. Every answer is picked, never typed, and unseen or
              previously missed questions come up first.
            </p>
            <p className="font-mono text-xs text-muted">{pool ? pool.length : "…"} questions</p>
          </header>
          <Step
            n={1}
            title="Pick the scope"
            aside={
              <button
                type="button"
                onClick={() => setSelected([])}
                aria-pressed={!selected.length}
                className={`rounded-full border px-3 py-1 ${focusRing} ${selected.length ? "border-border hover:text-text" : "border-accent bg-accent text-accent-contrast"}`}
              >
                Everything
              </button>
            }
          >
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-2">
              {tracks.map((t) => {
                const ids = t.modules.map((m) => m.id);
                const picked = ids.filter((i) => selected.includes(i)).length;
                return (
                  <button
                    key={t.id}
                    type="button"
                    aria-pressed={picked === ids.length ? true : picked ? "mixed" : false}
                    onClick={() => toggle(ids)}
                    className={`flex flex-col gap-0.5 rounded-xl border px-4 py-2.5 text-left ${focusRing} ${
                      picked === ids.length
                        ? "border-accent bg-accent/15"
                        : picked
                          ? "border-accent border-dashed bg-surface"
                          : "border-border bg-surface hover:border-accent/60"
                    }`}
                  >
                    <span className="text-sm font-semibold">{t.title}</span>
                    <span className="font-mono text-xs text-muted">
                      {picked && picked < ids.length
                        ? `${picked} of ${ids.length} topics`
                        : `${countOf(ids) ?? "…"} questions`}
                    </span>
                  </button>
                );
              })}
            </div>
            <button
              type="button"
              onClick={() => setPicking(true)}
              aria-haspopup="dialog"
              className={`inline-flex items-center gap-2 self-start rounded-lg border border-border bg-surface px-4 py-2 text-sm font-medium hover:border-accent ${focusRing}`}
            >
              <ListFilter aria-hidden="true" className="size-4 text-accent-text" /> Choose specific topics
            </button>
          </Step>
        </div>

        <aside
          aria-labelledby="settings-h"
          className="flex flex-col gap-4 rounded-2xl border border-border bg-surface p-5 lg:sticky lg:top-6 lg:col-start-2 lg:row-span-2 lg:row-start-1"
        >
          <h2 id="settings-h" className="flex items-center gap-3 text-lg font-semibold">
            <span
              aria-hidden="true"
              className="grid size-7 place-items-center rounded-full border border-accent font-mono text-sm font-normal text-accent-text"
            >
              2
            </span>
            Settings
          </h2>
          <div className="flex flex-col gap-2">
            <Segmented
              label="Mode"
              value={mode}
              onChange={setMode}
              options={QUIZ_MODES.map((m) => ({ value: m, label: QUIZ_MODE_INFO[m].label }))}
            />
            <p className="flex gap-2 text-xs text-muted">
              <Icon name={QUIZ_MODE_INFO[mode].icon} className="size-4 shrink-0 text-accent-text" />
              {QUIZ_MODE_INFO[mode].blurb}
            </p>
          </div>
          <Segmented
            label="Difficulty"
            value={difficulty}
            onChange={setDifficulty}
            options={[
              { value: "mixed", label: "Mixed" },
              { value: 1, label: "Easy" },
              { value: 2, label: "Medium" },
              { value: 3, label: "Hard" },
            ]}
          />
          {mode !== "survival" && (
            <Segmented
              label="Questions"
              value={length}
              onChange={setLength}
              options={QUIZ_LENGTHS.map((n) => ({ value: n, label: String(n) }))}
            />
          )}
          <Segmented
            label="Timer per question"
            value={timer}
            onChange={setTimer}
            options={QUIZ_TIMERS.map((n) => ({ value: n, label: n ? `${n}s` : "Off" }))}
          />
          <div className="flex flex-col gap-2 border-t border-border pt-4">
            <p className="text-sm">
              {scope} · {matching}
            </p>
            {best !== undefined && <p className="font-mono text-xs text-muted">Best: {best.toLocaleString()} pts</p>}
            {available !== null && mode !== "survival" && available > 0 && available < length && (
              <p className="text-xs text-muted">The round will have {available} questions.</p>
            )}
            <button
              type="button"
              disabled={!available}
              onClick={() => router.push(`/quiz/play/?${quizQuery({ ...config, seed: newSeed() })}`)}
              className={`inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-accent font-semibold text-accent-contrast shadow-glow hover:brightness-105 disabled:opacity-50 ${focusRing}`}
            >
              <Play aria-hidden="true" className="size-4 fill-current" /> Start quiz
            </button>
          </div>
        </aside>

        <div className="flex flex-col gap-4">
          <Link
            href="/review/"
            className={`flex items-center gap-3 rounded-2xl border border-border bg-surface p-4 text-sm hover:border-accent ${focusRing}`}
          >
            <RotateCcw aria-hidden="true" className="size-5 text-accent-text" />
            <span className="flex flex-col">
              <span className="font-semibold">Review deck</span>
              <span className="text-muted">{due ? `${due} due today` : "Missed questions come back here"}</span>
            </span>
          </Link>
          {hydrated && quiz.answered > 0 && (
            <dl className="grid grid-cols-3 gap-2 rounded-2xl border border-border bg-surface p-4 text-center">
              {[
                ["Answered", quiz.answered],
                ["Accuracy", `${Math.round((quiz.correct / quiz.answered) * 100)}%`],
                ["Rounds", quiz.sessions],
              ].map(([label, value]) => (
                <div key={label}>
                  <dt className="text-xs text-muted">{label}</dt>
                  <dd className="font-mono text-lg font-semibold">{value}</dd>
                </div>
              ))}
            </dl>
          )}
        </div>
      </div>

      <TopicPicker
        open={picking}
        tracks={tracks}
        selected={selected}
        onToggle={toggle}
        onClear={() => setSelected([])}
        onClose={() => setPicking(false)}
        summary={`${scope} · ${matching}`}
      />
    </div>
  );
}
