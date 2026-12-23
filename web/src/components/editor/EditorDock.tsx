"use client";

import dynamic from "next/dynamic";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { renderInline } from "@/components/lesson/inline";
import { ConsoleLines, ErrorBox, ExpectedOutput, TestList } from "@/components/sandbox/RunOutput";
import { useDock, type DockDoc } from "@/lib/editor/store";
import { useDraft } from "@/lib/editor/use-draft";
import { useHydrated } from "@/lib/editor/use-hydrated";
import { useProgress } from "@/lib/progress/store";
import type { SimRequest, TestEvent } from "@/lib/sandbox/protocol";
import { buildTypeProgram, gradeTypes, needsTypeCheck } from "@/lib/typecheck/program";
import { DEFAULT_HTML } from "@/lib/sandbox/dom/document";
import { useRun } from "@/lib/sandbox/use-run";
import type { EditorApi } from "./CodeEditor";
import { RequestPanel, SERVER_RE } from "./RequestPanel";
import { WebEditors } from "./WebEditors";
import { CircleCheck, Lightbulb, Play, RotateCcw, Square, SquarePen } from "lucide-react";

// Monaco is big: load it only when the dock first opens.
const CodeEditor = dynamic(() => import("./CodeEditor").then((m) => m.CodeEditor), {
  ssr: false,
  loading: () => <p className="p-3 font-mono text-xs text-muted">Loading editor…</p>,
});

type Tab = "console" | "tests" | "task" | "request";

const btn =
  "inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition focus-visible:outline-2 focus-visible:outline-accent-text disabled:opacity-50";

/** Bottom dock with the code editor. Mounted once in the root layout. */
export function EditorDock() {
  const { open, doc, height, fontSize, setOpen, setHeight, setFontSize } = useDock();
  const hydrated = useHydrated();
  const inPlayground = usePathname().startsWith("/playground"); // it has an editor of its own
  const visible = open && !!doc && !inPlayground;

  useEffect(() => {
    document.body.style.paddingBottom = visible ? `${height}px` : "";
    return () => {
      document.body.style.paddingBottom = "";
    };
  }, [visible, height]);

  if (!hydrated || !doc || inPlayground) return null;
  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="fixed right-4 bottom-4 z-40 rounded-full border border-border bg-surface px-4 py-2 text-sm font-medium shadow-glow hover:border-accent"
      >
        <SquarePen aria-hidden="true" className="mr-1.5 inline size-4" />
        Editor · {doc.title}
      </button>
    );
  }
  return (
    <section
      aria-label="Code editor"
      style={{ "--dock-h": `${height}px` } as React.CSSProperties}
      className="fixed inset-x-0 bottom-0 z-40 flex h-dvh flex-col md:h-[var(--dock-h)] border-t border-border bg-surface shadow-[0_-8px_30px_rgb(0_0_0/0.25)]"
    >
      <ResizeHandle height={height} onResize={setHeight} />
      {/* Remount per document: resets run state and the editor model */}
      <DockBody key={doc.id} doc={doc} fontSize={fontSize} setFontSize={setFontSize} onClose={() => setOpen(false)} />
    </section>
  );
}

function ResizeHandle({ height, onResize }: { height: number; onResize(h: number): void }) {
  const start = useRef<{ y: number; h: number } | null>(null);
  return (
    <div
      role="separator"
      aria-orientation="horizontal"
      aria-label="Resize editor"
      aria-valuenow={height}
      aria-valuemin={200}
      aria-valuemax={900}
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === "ArrowUp") onResize(height + 40);
        if (e.key === "ArrowDown") onResize(height - 40);
      }}
      onPointerDown={(e) => {
        start.current = { y: e.clientY, h: height };
        e.currentTarget.setPointerCapture(e.pointerId);
      }}
      onPointerMove={(e) => {
        if (start.current) onResize(start.current.h + (start.current.y - e.clientY));
      }}
      onPointerUp={() => {
        start.current = null;
      }}
      className="group hidden h-2 shrink-0 cursor-row-resize items-center justify-center md:flex focus-visible:outline-2 focus-visible:outline-accent-text"
    >
      <span className="h-1 w-12 rounded-full bg-border group-hover:bg-accent" />
    </div>
  );
}

function DockBody({
  doc,
  fontSize,
  setFontSize,
  onClose,
}: {
  doc: DockDoc;
  fontSize: number;
  setFontSize(px: number): void;
  onClose(): void;
}) {
  const { value: code, setValue: setCode, flush: flushCode, reset: resetCode } = useDraft(doc.id, doc.initialCode);
  const html = useDraft(`${doc.id}:html`, DEFAULT_HTML);
  const css = useDraft(`${doc.id}:css`, "");
  const dispatch = useProgress((s) => s.dispatch);
  const challenge = doc.challenge;
  const lessonKey = doc.lessonKey;
  const attempts = useProgress((s) =>
    lessonKey && challenge ? (s.lessons[lessonKey]?.challenges[challenge.id]?.attempts ?? 0) : 0,
  );
  const { state, run, stop, reset } = useRun();
  const [typeTests, setTypeTests] = useState<TestEvent[]>([]);
  const [checking, setChecking] = useState(false);
  const [hintsShown, setHintsShown] = useState(0);
  const [confirmSolution, setConfirmSolution] = useState(false);
  const [tab, setTab] = useState<Tab>(challenge ? "task" : "console");
  const api = useRef<EditorApi | null>(null);
  const preview = useRef<HTMLDivElement>(null);
  const requests = useRef<SimRequest[]>([]);
  const isServer = !!doc.node && SERVER_RE.test(code);

  // show runtime errors on the line in the editor
  useEffect(() => {
    api.current?.markError(state.error?.line ?? null, state.error ? `${state.error.name}: ${state.error.message}` : "");
  }, [state.error]);

  const busy = useRef(false); // type-checking: a second Ctrl+Enter must not start another run
  const { flush: flushHtml } = html;
  const { flush: flushCss } = css;
  const execute = useCallback(async () => {
    if (busy.current) return;
    flushCode();
    setTypeTests([]);
    if (!challenge) {
      setTab("console");
      if (lessonKey && doc.snippetId) dispatch({ type: "snippet-run", lessonKey, snippetId: doc.snippetId });
      requests.current = [];
      if (doc.dom) {
        flushHtml();
        flushCss();
        await run({ code, language: doc.language, dom: true, html: html.value, css: css.value }, preview.current);
      } else await run({ code, language: doc.language, node: doc.node });
      return;
    }
    setTab("tests");
    if (needsTypeCheck(challenge)) {
      reset();
      busy.current = true;
      setChecking(true);
      try {
        const { checkTypes } = await import("@/lib/typecheck/monaco");
        const diagnostics = await checkTypes(buildTypeProgram(challenge, code).source);
        setTypeTests(gradeTypes(challenge, code, diagnostics));
      } catch {
        // never pass a challenge that was not checked
        setTypeTests([
          {
            type: "test",
            name: "Type checker",
            pass: false,
            hidden: false,
            message: "It failed to load. Check your connection and run again.",
          },
        ]);
      } finally {
        busy.current = false;
        setChecking(false);
      }
    }
    await run({ code, language: challenge.language, tests: challenge.tests, expectConsole: challenge.expectedConsole });
  }, [
    challenge,
    code,
    html.value,
    css.value,
    flushCode,
    flushHtml,
    flushCss,
    doc.language,
    doc.snippetId,
    doc.node,
    doc.dom,
    lessonKey,
    dispatch,
    run,
    reset,
  ]);

  const send = (request: SimRequest) => {
    requests.current = [...requests.current, request];
    void run({ code, language: doc.language, node: true, requests: requests.current });
  };

  const allTests = useMemo(() => [...typeTests, ...state.tests], [typeTests, state.tests]);
  const finished = state.phase !== "idle" && state.phase !== "running";
  const passed = challenge && finished && allTests.length > 0 && allTests.every((t) => t.pass);

  // report each finished test run once (attempts, pass, XP)
  const reported = useRef<unknown>(null);
  useEffect(() => {
    if (!challenge || !lessonKey || !finished || reported.current === state) return;
    reported.current = state;
    dispatch({
      type: "challenge-result",
      lessonKey,
      challengeId: challenge.id,
      difficulty: challenge.difficulty,
      xp: challenge.xp,
      passed: !!passed,
    });
  }, [challenge, lessonKey, finished, passed, state, dispatch]);

  const running = state.phase === "running";
  const pending = running || checking;
  const solutionSuggested = attempts >= 3;

  return (
    <>
      <div className="flex flex-wrap items-center gap-2 border-b border-border px-3 pt-2 pb-2 md:pt-0">
        <div className="mr-auto flex min-w-0 flex-col">
          <h2 className="truncate text-sm font-semibold">{doc.title}</h2>
          {doc.context && <p className="truncate text-xs text-muted">{doc.context}</p>}
        </div>
        <span className="rounded bg-surface-2 px-1.5 py-0.5 font-mono text-[11px] text-muted">
          {doc.language === "ts" ? "TypeScript" : "JavaScript"}
        </span>
        {running ? (
          <button type="button" onClick={stop} className={`${btn} bg-danger/15 text-danger hover:bg-danger/25`}>
            <Square aria-hidden="true" className="size-3 fill-current" /> Stop
          </button>
        ) : (
          <button
            type="button"
            onClick={execute}
            disabled={checking}
            title="Ctrl/⌘ + Enter"
            className={`${btn} bg-accent text-accent-contrast hover:brightness-95`}
          >
            <Play aria-hidden="true" className="size-3 fill-current" />{" "}
            {checking ? "Checking types…" : challenge ? "Run tests" : "Run"}
          </button>
        )}
        <button
          type="button"
          onClick={() => {
            resetCode();
            html.reset();
            css.reset();
            reset();
            setTypeTests([]);
          }}
          className={`${btn} text-muted hover:bg-surface-2 hover:text-text`}
        >
          <RotateCcw aria-hidden="true" className="size-3.5" /> Reset
        </button>
        {challenge && (
          <>
            <button
              type="button"
              disabled={hintsShown >= challenge.hints.length}
              onClick={() => {
                setHintsShown((n) => n + 1);
                if (lessonKey) dispatch({ type: "challenge-help", lessonKey, challengeId: challenge.id, kind: "hint" });
                setTab("task");
              }}
              className={`${btn} text-muted hover:bg-surface-2 hover:text-text`}
            >
              <Lightbulb aria-hidden="true" className="size-3.5" /> Hint ({challenge.hints.length - hintsShown})
            </button>
            {confirmSolution ? (
              <span className="flex items-center gap-1 text-xs">
                Replace your code?
                <button
                  type="button"
                  onClick={() => {
                    setCode(challenge.solution);
                    setConfirmSolution(false);
                    if (lessonKey) dispatch({ type: "challenge-help", lessonKey, challengeId: challenge.id, kind: "solution" }); // prettier-ignore
                  }}
                  className={`${btn} bg-surface-2 text-text`}
                >
                  Yes
                </button>
                <button type="button" onClick={() => setConfirmSolution(false)} className={`${btn} text-muted`}>
                  Cancel
                </button>
              </span>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmSolution(true)}
                className={`${btn} ${solutionSuggested ? "border border-accent text-accent-text" : "text-muted"} hover:bg-surface-2 hover:text-text`}
              >
                Solution
              </button>
            )}
          </>
        )}
        <span className="flex items-center" aria-label="Font size">
          <button type="button" onClick={() => setFontSize(fontSize - 1)} className={`${btn} text-muted`}>
            A−<span className="sr-only">: smaller font</span>
          </button>
          <button type="button" onClick={() => setFontSize(fontSize + 1)} className={`${btn} text-muted`}>
            A+<span className="sr-only">: larger font</span>
          </button>
        </span>
        <button
          type="button"
          onClick={onClose}
          className={`${btn} text-muted hover:text-text`}
          aria-label="Minimize editor"
        >
          ▾
        </button>
      </div>

      <div className="grid min-h-0 flex-1 grid-rows-[1fr_1fr] md:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] md:grid-rows-1">
        <div className="min-h-0 border-b border-border md:border-r md:border-b-0">
          {doc.dom ? (
            <WebEditors
              path={doc.id.replace(/[^\w/-]+/g, "_")}
              html={html.value}
              css={css.value}
              js={code}
              fontSize={fontSize}
              onChange={(pane, value) => ({ html: html.setValue, css: css.setValue, js: setCode })[pane](value)}
              onRun={execute}
              apiRef={api}
            />
          ) : (
            <CodeEditor
              path={`${doc.id.replace(/[^\w/-]+/g, "_")}.${doc.language}`}
              language={doc.language}
              value={code}
              fontSize={fontSize}
              onChange={setCode}
              onRun={execute}
              apiRef={api}
            />
          )}
        </div>
        <div className="flex min-h-0 flex-col">
          {doc.dom && (
            <div ref={preview} data-testid="preview" className="h-1/2 shrink-0 border-b border-border bg-white" />
          )}
          <div role="tablist" aria-label="Output" className="flex shrink-0 gap-1 border-b border-border px-2 pt-1">
            {(challenge
              ? (["task", "tests", "console"] as Tab[])
              : ((isServer ? ["console", "request"] : ["console"]) as Tab[])
            ).map((t) => (
              <button
                key={t}
                type="button"
                role="tab"
                aria-selected={tab === t}
                onClick={() => setTab(t)}
                className={`rounded-t-md px-3 py-1 text-xs capitalize ${tab === t ? "bg-bg text-text" : "text-muted hover:text-text"}`}
              >
                {t}
                {t === "tests" && allTests.length > 0 && ` ${allTests.filter((x) => x.pass).length}/${allTests.length}`}
              </button>
            ))}
            {state.ms !== null && !running && (
              <span className="ml-auto self-center font-mono text-[11px] text-muted">{Math.round(state.ms)} ms</span>
            )}
          </div>
          <div role="tabpanel" className="min-h-0 flex-1 overflow-auto bg-bg" aria-live="polite">
            {tab === "task" && challenge && (
              <div className="flex flex-col gap-3 p-3 text-sm leading-6">
                {challenge.prompt.split(/\n{2,}/).map((p, i) => (
                  <p key={i}>{renderInline(p)}</p>
                ))}
                {challenge.hints.slice(0, hintsShown).map((h, i) => (
                  <p key={i} className="rounded-md border border-accent/40 bg-accent/10 px-3 py-2">
                    <span className="font-semibold">Hint {i + 1}: </span>
                    {renderInline(h)}
                  </p>
                ))}
              </div>
            )}
            {tab === "tests" && (
              <>
                {passed && (
                  <p
                    role="status"
                    className="flex items-center gap-1.5 border-b border-border bg-success/10 px-3 py-2 text-sm font-semibold text-success"
                  >
                    <CircleCheck aria-hidden="true" className="size-4" /> Challenge passed
                    {attempts === 0 ? " on the first try" : ""}!
                  </p>
                )}
                {allTests.length && !checking ? (
                  <TestList tests={allTests} />
                ) : (
                  <p className="px-3 py-2 font-mono text-xs text-muted">
                    {pending ? "Running tests…" : "Run the tests to see results."}
                  </p>
                )}
                {state.error && (
                  <ErrorBox error={state.error} where={state.error.line ? `line ${state.error.line}` : null} />
                )}
              </>
            )}
            {tab === "request" && isServer && (
              <RequestPanel responses={state.responses} pending={pending} onSend={send} />
            )}
            {tab === "console" && (
              <>
                <ConsoleLines lines={state.lines} phase={state.phase} />
                {state.error && (
                  <ErrorBox error={state.error} where={state.error.line ? `line ${state.error.line}` : null} />
                )}
                {!running && doc.expected && <ExpectedOutput expected={doc.expected} lines={state.lines} />}
              </>
            )}
          </div>
        </div>
      </div>
    </>
  );
}
