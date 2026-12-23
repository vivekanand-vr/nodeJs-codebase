"use client";
/**
 * One quiz question of any kind, controlled by the parent. `response` holds original option
 * indexes (the line number for "line"); `reveal` shows what was right.
 */
import { CircleCheck, CircleX } from "lucide-react";
import { renderInline } from "@/components/lesson/inline";
import { CodeView } from "@/components/guess/CodeView";
import { tokenize } from "@/lib/guess/tokens";
import { isComplete, submitsOnClick } from "@/lib/quiz/grade";
import type { PlayItem } from "@/lib/quiz/select";

const ring = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-text";

const KIND_HINT = {
  single: "Pick one answer",
  multi: "Pick every correct answer",
  boolean: "True or false?",
  fill: "Pick what goes in the blank",
  line: "Click the line",
  match: "Match each item on the left",
} as const;

type Status = "idle" | "picked" | "correct" | "wrong" | "missed";

const TONE: Record<Status, string> = {
  idle: "border-border bg-surface hover:border-accent",
  picked: "border-accent bg-accent/10",
  correct: "border-success bg-success/10",
  wrong: "border-danger bg-danger/10",
  missed: "border-success border-dashed bg-surface",
};

function Mark({ status }: { status: Status }) {
  if (status === "idle" || status === "picked") return null;
  const good = status !== "wrong";
  return (
    <>
      {good ? (
        <CircleCheck aria-hidden="true" className="size-5 shrink-0 text-success" />
      ) : (
        <CircleX aria-hidden="true" className="size-5 shrink-0 text-danger" />
      )}
      <span className="sr-only">
        {status === "correct" ? "Correct answer" : status === "missed" ? "Correct, not picked" : "Your answer, wrong"}
      </span>
    </>
  );
}

export function QuestionView({
  item,
  response,
  onChange,
  onSubmit,
  reveal = false,
  disabled = false,
}: {
  item: PlayItem;
  response: number[];
  onChange: (response: number[]) => void;
  onSubmit: (response: number[]) => void;
  reveal?: boolean;
  disabled?: boolean;
}) {
  const { q, order } = item;
  const locked = disabled || reveal;
  const language = q.language === "ts" ? "TypeScript" : "JavaScript";

  const status = (value: number): Status => {
    const picked = response.includes(value);
    if (!reveal) return picked ? "picked" : "idle";
    const right = q.answer.includes(value);
    if (right) return q.kind === "multi" && !picked ? "missed" : "correct";
    return picked ? "wrong" : "idle";
  };

  const choose = (value: number) => {
    if (q.kind === "multi") {
      onChange(response.includes(value) ? response.filter((v) => v !== value) : [...response, value]);
    } else if (submitsOnClick(q)) {
      onChange([value]);
      onSubmit([value]);
    }
  };

  const lineClass = (n: number) => {
    const s = status(n);
    return s === "correct" ? "bg-success/15" : s === "wrong" ? "bg-danger/15" : s === "picked" ? "bg-accent/15" : "";
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <p className="font-mono text-xs tracking-wider text-muted uppercase">{KIND_HINT[q.kind]}</p>
        <h2 className="text-xl leading-snug font-semibold">{renderInline(q.prompt)}</h2>
      </div>

      {q.kind === "line" ? (
        <div
          role="group"
          aria-label="Code lines"
          className="overflow-x-auto rounded-xl border border-border bg-surface py-2 font-mono text-[13.5px]"
        >
          {q.code!.split("\n").map((line, i) => (
            <button
              key={i}
              type="button"
              disabled={locked}
              onClick={() => choose(i + 1)}
              data-status={status(i + 1)}
              className={`flex w-full min-w-max items-center gap-3 px-3 py-1 text-left ${ring} ${lineClass(i + 1)} ${
                locked ? "" : "hover:bg-surface-2"
              }`}
            >
              <span className="w-6 shrink-0 text-right text-xs text-muted select-none">
                <span className="sr-only">Line </span>
                {i + 1}
              </span>
              <code className="whitespace-pre">
                {tokenize(line).map(
                  (t, j) =>
                  <span key={j} className={t.kind === "keyword" ? "font-medium text-accent-text" : t.kind === "string" ? "text-success" : t.kind === "comment" ? "text-muted italic" : ""}>{t.text}</span>, // prettier-ignore
                )}
              </code>
              {reveal && <Mark status={status(i + 1)} />}
            </button>
          ))}
        </div>
      ) : (
        q.code && <CodeView code={q.code} language={language} />
      )}

      {q.kind === "match" ? (
        <ul className="flex flex-col gap-2">
          {q.left!.map((left, i) => {
            const picked = response[i] ?? -1;
            const s: Status = !reveal ? "idle" : picked === q.answer[i] ? "correct" : "wrong";
            return (
              <li
                key={left}
                data-status={s}
                className={`flex flex-wrap items-center gap-3 rounded-xl border p-3 ${reveal ? TONE[s] : "border-border bg-surface"}`}
              >
                <span className="min-w-40 flex-1 font-mono text-sm break-words">{left}</span>
                <select
                  aria-label={`Match for ${left}`}
                  disabled={locked}
                  value={picked}
                  onChange={(e) => {
                    const next = q.left!.map((_, k) => response[k] ?? -1);
                    next[i] = Number(e.target.value);
                    onChange(next);
                  }}
                  className={`max-w-full min-w-48 rounded-lg border border-border bg-surface-2 px-3 py-2 text-sm ${ring}`}
                >
                  <option value={-1}>Choose…</option>
                  {order.map((o) => (
                    <option key={o} value={o}>
                      {q.options[o]}
                    </option>
                  ))}
                </select>
                {reveal && <Mark status={s} />}
                {s === "wrong" && <span className="w-full text-sm text-success">→ {q.options[q.answer[i]]}</span>}
              </li>
            );
          })}
        </ul>
      ) : (
        q.kind !== "line" && (
          <div role="group" aria-label="Answer options" className="grid gap-3 sm:grid-cols-2">
            {order.map((value, i) => {
              const s = status(value);
              return (
                <button
                  key={value}
                  type="button"
                  disabled={locked}
                  onClick={() => choose(value)}
                  aria-pressed={q.kind === "multi" ? response.includes(value) : undefined}
                  aria-keyshortcuts={String(i + 1)}
                  data-status={s}
                  className={`flex items-start gap-3 rounded-xl border p-4 text-left transition ${ring} ${
                    locked && s === "idle" ? "border-border bg-surface opacity-60" : TONE[s]
                  }`}
                >
                  <kbd className="mt-0.5 grid size-6 shrink-0 place-items-center rounded border border-border bg-surface-2 font-mono text-xs text-muted">
                    {i + 1}
                  </kbd>
                  <span className="min-w-0 flex-1 font-mono text-sm break-words whitespace-pre-wrap">
                    {q.options[value]}
                  </span>
                  <Mark status={s} />
                </button>
              );
            })}
          </div>
        )
      )}

      {!locked && !submitsOnClick(q) && (
        <button
          type="button"
          onClick={() => onSubmit(response)}
          disabled={!isComplete(q, response)}
          className={`self-start rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-accent-contrast hover:brightness-95 disabled:opacity-50 ${ring}`}
        >
          Submit answer
        </button>
      )}
    </div>
  );
}
