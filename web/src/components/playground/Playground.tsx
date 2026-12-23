"use client";
/** A free editor with saved scratch files, a page mode and links that carry the code (§9.6). */
import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState } from "react";
import { FilePlus, Link2, Play, Square, Trash2 } from "lucide-react";
import { ConsoleLines, ErrorBox } from "@/components/sandbox/RunOutput";
import type { EditorApi } from "@/components/editor/CodeEditor";
import { RequestPanel, SERVER_RE } from "@/components/editor/RequestPanel";
import { WebEditors } from "@/components/editor/WebEditors";
import { useDock } from "@/lib/editor/store";
import { useHydrated } from "@/lib/editor/use-hydrated";
import { decodeShare, encodeShare, KINDS, MAX_FILES, starter, type FileKind, type ScratchFile } from "@/lib/playground/files"; // prettier-ignore
import { usePlayground } from "@/lib/playground/store";
import type { SimRequest } from "@/lib/sandbox/protocol";
import { useRun } from "@/lib/sandbox/use-run";

const CodeEditor = dynamic(() => import("@/components/editor/CodeEditor").then((m) => m.CodeEditor), {
  ssr: false,
  loading: () => <p className="p-3 font-mono text-xs text-muted">Loading editor…</p>,
});

const btn =
  "inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-sm transition hover:border-accent focus-visible:outline-2 focus-visible:outline-accent-text disabled:opacity-50";
const field =
  "rounded-lg border border-border bg-surface px-3 py-1.5 text-sm focus-visible:outline-2 focus-visible:outline-accent-text";

export function Playground() {
  const hydrated = useHydrated();
  const { files, activeId, open } = usePlayground();
  const [notice, setNotice] = useState<string | null>(null);

  // a shared link: open its file (without running it) and clean the address bar
  useEffect(() => {
    const read = () => {
      const shared = decodeShare(window.location.hash);
      if (shared === undefined) return;
      window.history.replaceState(null, "", window.location.pathname);
      if (!shared) setNotice("This link is damaged, so its code can't be opened.");
      else if (open(shared)) setNotice(`Opened “${shared.name}” from a link. Read it before you run it.`);
      else setNotice(`You already have ${MAX_FILES} files. Delete one, then open the link again.`);
    };
    read();
    window.addEventListener("hashchange", read);
    return () => window.removeEventListener("hashchange", read);
  }, [open]);

  if (!hydrated) return <p className="text-muted">Loading the playground…</p>;
  const file = files.find((f) => f.id === activeId) ?? files[0];
  return (
    <>
      {/* always mounted, so screen readers announce changes */}
      <p role="status" className="text-sm text-muted empty:hidden">
        {notice}
      </p>
      {/* remount per file and kind: resets run state and the editor model */}
      <Workspace key={`${file.id}:${file.kind}`} file={file} setNotice={setNotice} />
    </>
  );
}

function Workspace({ file, setNotice }: { file: ScratchFile; setNotice(text: string | null): void }) {
  const { files, create, select, update, remove } = usePlayground();
  const fontSize = useDock((s) => s.fontSize);
  const { state, run, stop } = useRun();
  const [tab, setTab] = useState<"console" | "request">("console");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const api = useRef<EditorApi | null>(null);
  const preview = useRef<HTMLDivElement>(null);
  const requests = useRef<SimRequest[]>([]);

  const web = file.kind === "web";
  const isServer = file.kind === "node" && SERVER_RE.test(file.code);
  const running = state.phase === "running";
  const full = files.length >= MAX_FILES;

  useEffect(() => {
    api.current?.markError(state.error?.line ?? null, state.error ? `${state.error.name}: ${state.error.message}` : "");
  }, [state.error]);

  const { code, html, css, kind } = file;
  const start = useCallback(
    (sent: SimRequest[]) => {
      requests.current = sent;
      const language = kind === "ts" ? "ts" : "js";
      void run(
        { code, language, node: kind === "node", dom: kind === "web", html, css, requests: sent },
        preview.current,
      );
    },
    [code, html, css, kind, run],
  );
  const execute = useCallback(() => {
    setTab("console");
    start([]);
  }, [start]);

  const changeKind = (next: FileKind) => {
    // an untouched starter becomes the new kind's starter; edited code is kept
    const pristine = starter(kind, "");
    const untouched = code === pristine.code && html === pristine.html && css === pristine.css;
    const fresh = starter(next, file.name);
    if (untouched) update(file.id, fresh);
    else update(file.id, { kind: next, html: html || (next === "web" ? '<div id="app"></div>\n' : "") });
  };

  const share = async () => {
    const url = `${window.location.origin}${window.location.pathname}${encodeShare(file)}`;
    try {
      await navigator.clipboard.writeText(url);
      setNotice(
        url.length > 8000
          ? "Link copied. It is long, so some chat apps may cut it off."
          : "Link copied. It contains the code itself; nothing was uploaded.",
      );
    } catch {
      window.history.replaceState(null, "", url);
      setNotice("Couldn't reach the clipboard. The link is in the address bar instead.");
    }
  };

  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <select
          aria-label="File"
          value={file.id}
          onChange={(e) => select(e.target.value)}
          className={`${field} max-w-48`}
        >
          {files.map((f) => (
            <option key={f.id} value={f.id}>
              {f.name}
            </option>
          ))}
        </select>
        <input
          aria-label="File name"
          defaultValue={file.name}
          maxLength={60}
          onBlur={(e) => {
            const name = e.target.value.trim();
            if (name) update(file.id, { name });
            else e.target.value = file.name;
          }}
          onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
          className={`${field} w-40`}
        />
        <select
          aria-label="File type"
          value={kind}
          onChange={(e) => changeKind(e.target.value as FileKind)}
          className={field}
        >
          {KINDS.map((k) => (
            <option key={k.id} value={k.id}>
              {k.label}
            </option>
          ))}
        </select>
        <button type="button" onClick={() => create(kind)} disabled={full} className={btn}>
          <FilePlus aria-hidden="true" className="size-4" /> New
        </button>
        {confirmDelete ? (
          <span className="flex items-center gap-2 text-sm">
            Delete “{file.name}”?
            <button type="button" onClick={() => remove(file.id)} className={`${btn} text-danger`}>
              Delete
            </button>
            <button type="button" onClick={() => setConfirmDelete(false)} className={btn}>
              Keep
            </button>
          </span>
        ) : (
          <button type="button" onClick={() => setConfirmDelete(true)} aria-label="Delete file" className={btn}>
            <Trash2 aria-hidden="true" className="size-4" />
          </button>
        )}
        <span className="ml-auto flex gap-2">
          <button type="button" onClick={share} className={btn}>
            <Link2 aria-hidden="true" className="size-4" /> Share link
          </button>
          {running ? (
            <button type="button" onClick={stop} className={`${btn} text-danger`}>
              <Square aria-hidden="true" className="size-3 fill-current" /> Stop
            </button>
          ) : (
            <button
              type="button"
              onClick={execute}
              title="Ctrl/⌘ + Enter"
              className={`${btn} border-accent bg-accent font-semibold text-accent-contrast`}
            >
              <Play aria-hidden="true" className="size-3 fill-current" /> Run
            </button>
          )}
        </span>
      </div>

      <div className="grid min-h-[70vh] flex-1 grid-rows-[minmax(18rem,1fr)_minmax(18rem,1fr)] overflow-hidden rounded-2xl border border-border bg-surface xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] xl:grid-rows-1">
        <div className="min-h-0 border-b border-border xl:border-r xl:border-b-0">
          {web ? (
            <WebEditors
              path={`playground/${file.id}`}
              html={html}
              css={css}
              js={code}
              fontSize={fontSize}
              onChange={(pane, value) => update(file.id, { [pane === "js" ? "code" : pane]: value })}
              onRun={execute}
              apiRef={api}
            />
          ) : (
            <CodeEditor
              path={`playground/${file.id}.${kind === "ts" ? "ts" : "js"}`}
              language={kind === "ts" ? "ts" : "js"}
              value={code}
              fontSize={fontSize}
              onChange={(value) => update(file.id, { code: value })}
              onRun={execute}
              apiRef={api}
            />
          )}
        </div>
        <div className="flex min-h-0 flex-col">
          {web && (
            <div ref={preview} data-testid="preview" className="h-3/5 shrink-0 border-b border-border bg-white" />
          )}
          <div className="flex shrink-0 items-center gap-1 border-b border-border px-2 py-1">
            {(isServer ? (["console", "request"] as const) : (["console"] as const)).map((t) => (
              <button
                key={t}
                type="button"
                aria-pressed={tab === t}
                onClick={() => setTab(t)}
                className={`rounded-md px-3 py-1 text-xs capitalize ${tab === t ? "bg-surface-2 text-text" : "text-muted hover:text-text"}`}
              >
                {t}
              </button>
            ))}
            {state.ms !== null && !running && (
              <span className="ml-auto font-mono text-[11px] text-muted">{Math.round(state.ms)} ms</span>
            )}
          </div>
          <div className="min-h-0 flex-1 overflow-auto bg-bg" aria-live="polite">
            {tab === "request" && isServer ? (
              <RequestPanel
                responses={state.responses}
                pending={running}
                onSend={(request) => start([...requests.current, request])}
              />
            ) : (
              <>
                <ConsoleLines lines={state.lines} phase={state.phase} />
                {state.error && (
                  <ErrorBox error={state.error} where={state.error.line ? `line ${state.error.line}` : null} />
                )}
              </>
            )}
          </div>
        </div>
      </div>
      <p className="text-xs text-muted">Files are saved in this browser as you type.</p>
    </>
  );
}
