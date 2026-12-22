"use client";

import { useState } from "react";
import { renderInline } from "@/components/lesson/inline";
import { useQuestionStats } from "@/lib/guess/store";
import { useHydrated } from "@/lib/editor/use-hydrated";
import { XP } from "@/lib/progress/engine";
import { useProgress } from "@/lib/progress/store";
import { isCorrect } from "@/lib/quiz/grade";
import type { PlayItem } from "@/lib/quiz/select";
import { QuestionView } from "./QuestionView";

export function MiniCheck({ lessonKey, items }: { lessonKey: string; items: PlayItem[] }) {
  return (
    <section id="mini-check" aria-labelledby="mini-check-h" className="flex scroll-mt-20 flex-col gap-4">
      <div className="flex flex-col gap-1">
        <h2 id="mini-check-h" className="text-xl font-semibold">
          Mini-check
        </h2>
        <p className="text-sm text-muted">
          {items.length} quick questions. +{XP.miniCheck} XP for each one you get right first time.
        </p>
      </div>
      <ol className="flex flex-col gap-4">
        {items.map((item) => (
          <li key={item.q.id} className="rounded-2xl border border-border bg-surface-2 p-5" data-testid="mini-question">
            <MiniQuestion lessonKey={lessonKey} item={item} />
          </li>
        ))}
      </ol>
    </section>
  );
}

function MiniQuestion({ lessonKey, item }: { lessonKey: string; item: PlayItem }) {
  const [response, setResponse] = useState<number[]>([]);
  const [submitted, setSubmitted] = useState(false);
  const hydrated = useHydrated();
  const dispatch = useProgress((s) => s.dispatch);
  const before = useProgress((s) => s.lessons[lessonKey]?.miniCheck[item.q.id]);
  // answered on an earlier visit: show the answer, with a way to try again
  const [retrying, setRetrying] = useState(false);
  const revisited = hydrated && before !== undefined && !submitted && !retrying;
  const reveal = submitted || revisited;
  const right = revisited ? before : submitted && isCorrect(item.q, response);

  const submit = (picked: number[]) => {
    setResponse(picked);
    setSubmitted(true);
    const correct = isCorrect(item.q, picked);
    dispatch({ type: "minicheck", lessonKey, questionId: item.q.id, correct });
    useQuestionStats.getState().record(item.q.id, correct);
  };

  return (
    <div className="flex flex-col gap-3">
      <QuestionView
        item={item}
        response={revisited ? (item.q.kind === "line" || item.q.kind === "match" ? item.q.answer : []) : response}
        onChange={setResponse}
        onSubmit={submit}
        reveal={reveal}
      />
      {reveal && (
        <div role="status" className="flex flex-col gap-2 text-sm">
          <p className={`font-semibold ${right ? "text-success" : "text-danger"}`}>
            {revisited
              ? right
                ? "You got this right before."
                : "You missed this before."
              : right
                ? "Correct"
                : "Not quite"}{" "}
            {/* prettier-ignore */}
          </p>
          <p className="text-muted">{renderInline(item.q.explanation)}</p>
          <button
            type="button"
            onClick={() => {
              setResponse([]);
              setSubmitted(false);
              setRetrying(true);
            }}
            className="self-start text-accent-text underline"
          >
            Try again
          </button>
        </div>
      )}
    </div>
  );
}
