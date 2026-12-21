"use client";

import type { ConsoleEvent, ErrorEvent, TestEvent } from "@/lib/sandbox/protocol";
import type { RunPhase } from "@/lib/sandbox/use-run";
import { compareOutput } from "@/lib/sandbox/expected";
import { Check, Dot, X } from "lucide-react";

const LEVEL_CLASS: Record<ConsoleEvent["level"], string> = {
  log: "text-text",
  info: "text-text",
  debug: "text-muted",
  warn: "text-accent-text bg-accent/10",
  error: "text-danger bg-danger/10",
};

export function ConsoleLines({ lines, phase }: { lines: ConsoleEvent[]; phase: RunPhase }) {
  if (!lines.length) {
    return (
      <p className="px-3 py-2 font-mono text-xs text-muted">
        {phase === "running" ? "Running…" : phase === "idle" ? "Output appears here." : "(no output)"}
      </p>
    );
  }
  return (
    <ol aria-label="Console output" className="font-mono text-[13px] leading-relaxed">
      {lines.map((l, i) => (
        <li
          key={i}
          className={`border-b border-border/60 px-3 py-0.5 whitespace-pre-wrap break-words ${LEVEL_CLASS[l.level]}`}
        >
          {l.text}
        </li>
      ))}
    </ol>
  );
}

const KIND_LABEL: Record<ErrorEvent["kind"], string> = {
  syntax: "Syntax error",
  uncaught: "Uncaught",
  unhandled: "Unhandled rejection",
  limit: "Stopped",
};

export function ErrorBox({ error, where }: { error: ErrorEvent; where?: string | null }) {
  return (
    <div role="alert" className="border-l-4 border-danger bg-danger/10 px-3 py-2 font-mono text-[13px]">
      <p className="text-danger">
        <span className="font-semibold">
          {error.kind === "limit" ? KIND_LABEL.limit : `${KIND_LABEL[error.kind]} ${error.name}`}
        </span>
        {error.kind !== "limit" && ": "}
        {error.kind === "limit" ? `: ${error.message}` : error.message}
      </p>
      {where && <p className="mt-0.5 text-xs text-muted">at {where}</p>}
    </div>
  );
}

export function TestList({ tests }: { tests: TestEvent[] }) {
  if (!tests.length) return null;
  const passed = tests.filter((t) => t.pass).length;
  return (
    <div className="flex flex-col">
      <p className={`px-3 py-2 text-sm font-semibold ${passed === tests.length ? "text-success" : "text-danger"}`}>
        {passed}/{tests.length} tests passed
      </p>
      <ul aria-label="Test results" className="flex flex-col">
        {tests.map((t, i) => (
          <li key={i} className="flex gap-2 border-t border-border px-3 py-1.5 text-sm">
            <span aria-hidden="true" className={`mt-0.5 ${t.pass ? "text-success" : "text-danger"}`}>
              {t.pass ? <Check className="size-4" /> : <X className="size-4" />}
            </span>
            <span className="flex min-w-0 flex-col">
              <span>
                {t.name}
                {t.hidden && <span className="ml-2 font-mono text-xs text-muted">hidden</span>}
                <span className="sr-only">{t.pass ? " — passed" : " — failed"}</span>
              </span>
              {!t.pass && t.message && !t.hidden && (
                <span className="font-mono text-xs whitespace-pre-wrap text-muted">{t.message}</span>
              )}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** The lesson's `// Output:` comments next to what actually printed. */
export function ExpectedOutput({ expected, lines }: { expected: string[]; lines: ConsoleEvent[] }) {
  if (!expected.length) return null;
  const cmp = compareOutput(
    expected,
    lines.map((l) => l.text),
  );
  return (
    <div className="flex flex-col border-t border-border">
      <p className="px-3 pt-2 text-xs text-muted">
        Expected, from the lesson&apos;s <code className="font-mono">{"// Output:"}</code> comments —{" "}
        <span className={cmp.matched === cmp.total ? "text-success" : "text-text"}>
          {cmp.matched}/{cmp.total} seen
        </span>
      </p>
      <ul className="px-3 py-1.5 font-mono text-xs">
        {cmp.items.map((item, i) => (
          <li key={i} className="flex gap-2">
            <span aria-hidden="true" className={`mt-px ${item.matched ? "text-success" : "text-muted"}`}>
              {item.matched ? <Check className="size-3.5" /> : <Dot className="size-3.5" />}
            </span>
            <span className={item.matched ? "text-muted" : "text-text"}>
              {item.text}
              <span className="sr-only">{item.matched ? " (seen)" : " (not seen)"}</span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
