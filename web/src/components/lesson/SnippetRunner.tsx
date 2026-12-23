"use client";

import type { SectionRun, ViewOnlyReason } from "@/lib/content/types";
import { useDock } from "@/lib/editor/store";
import { useProgress } from "@/lib/progress/store";
import { describeLine, editorCode } from "@/lib/sandbox/program";
import { useRun } from "@/lib/sandbox/use-run";
import { ConsoleLines, ErrorBox, ExpectedOutput } from "@/components/sandbox/RunOutput";
import { useRef } from "react";
import { Play, Square, SquarePen } from "lucide-react";

const VIEW_ONLY: Record<ViewOnlyReason, string> = {
  node: "Uses parts of Node.js the browser can't simulate — run it locally with Node.",
  react: "React/JSX example — read-only.",
  "ts-compiler": "Needs the full TypeScript compiler (decorators/namespaces) — run it with tsx or ts-node.",
  module: "Imports other files — run it locally.",
};

interface Props {
  /** draft id, e.g. "promises/promise-combinators#3" */
  id: string;
  title: string;
  context: string;
  language: "js" | "ts";
  run: SectionRun | null;
  viewOnly: ViewOnlyReason | null;
  expected: string[];
  /** progress: the lesson this snippet counts toward, and its id within it */
  lessonKey: string;
  snippetId: string;
}

const button =
  "inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition focus-visible:outline-2 focus-visible:outline-accent-text disabled:opacity-50";

export function SnippetRunner({
  id,
  title,
  context,
  language,
  run: program,
  viewOnly,
  expected,
  lessonKey,
  snippetId,
}: Props) {
  const { state, run, stop } = useRun();
  const openDoc = useDock((s) => s.openDoc);
  const preview = useRef<HTMLDivElement>(null);
  const dispatch = useProgress((s) => s.dispatch);

  if (!program) {
    return (
      <p className="border-t border-border bg-surface-2 px-4 py-2 text-xs text-muted">
        <span aria-hidden="true">▷ </span>
        {VIEW_ONLY[viewOnly ?? "node"]}
      </p>
    );
  }

  const running = state.phase === "running";
  const started = state.phase !== "idle";
  return (
    <div className="border-t border-border bg-surface-2">
      <div className="flex flex-wrap items-center gap-2 px-3 py-1.5">
        {running ? (
          <button type="button" onClick={stop} className={`${button} bg-danger/15 text-danger hover:bg-danger/25`}>
            <Square aria-hidden="true" className="size-3 fill-current" /> Stop
          </button>
        ) : (
          <button
            type="button"
            onClick={() => {
              dispatch({ type: "snippet-run", lessonKey, snippetId });
              const { program: code, muted: mutedLines, node, dom } = program;
              void run({ code, language, mutedLines, node, dom }, preview.current);
            }}
            className={`${button} bg-accent text-accent-contrast hover:brightness-95`}
            aria-label={`Run: ${title}`}
          >
            <Play aria-hidden="true" className="size-3 fill-current" /> Run
          </button>
        )}
        <button
          type="button"
          onClick={() =>
            openDoc({
              id,
              title,
              context,
              language,
              initialCode: editorCode(program),
              expected,
              lessonKey,
              snippetId,
              node: program.node,
              dom: program.dom,
            })
          }
          className={`${button} text-muted hover:bg-surface hover:text-text`}
        >
          <SquarePen aria-hidden="true" className="size-3.5" /> Open in editor
        </button>
        {program.deps.length > 0 && (
          <span className="text-xs text-muted">
            uses code from section{program.deps.length > 1 ? "s" : ""} {program.deps.join(", ")}
          </span>
        )}
        {program.node && <span className="text-xs text-muted">simulated Node</span>}
        {state.ms !== null && !running && (
          <span className="ml-auto font-mono text-xs text-muted">{Math.round(state.ms)} ms</span>
        )}
      </div>
      {program.dom && (
        <div ref={preview} hidden={!started} data-testid="preview" className="h-56 border-t border-border bg-white" />
      )}
      {started && (
        <div className="border-t border-border bg-bg" aria-live="polite">
          <ConsoleLines lines={state.lines} phase={state.phase} />
          {state.error && <ErrorBox error={state.error} where={describeLine(program, state.error.line)} />}
          {!running && <ExpectedOutput expected={expected} lines={state.lines} />}
        </div>
      )}
    </div>
  );
}
