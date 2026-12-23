"use client";
/** The HTML, CSS and JS panes of a page: one editor, three tabs. */
import dynamic from "next/dynamic";
import { useState } from "react";
import type { EditorApi } from "./CodeEditor";

// Monaco is big: load it only when an editor first opens.
const CodeEditor = dynamic(() => import("./CodeEditor").then((m) => m.CodeEditor), {
  ssr: false,
  loading: () => <p className="p-3 font-mono text-xs text-muted">Loading editor…</p>,
});

export type Pane = "html" | "css" | "js";
const LABEL: Record<Pane, string> = { html: "HTML", css: "CSS", js: "JS" };

export function WebEditors({
  path,
  html,
  css,
  js,
  fontSize,
  onChange,
  onRun,
  apiRef,
}: {
  path: string;
  html: string;
  css: string;
  js: string;
  fontSize: number;
  onChange(pane: Pane, value: string): void;
  onRun(): void;
  apiRef: React.RefObject<EditorApi | null>;
}) {
  const [pane, setPane] = useState<Pane>("js");
  return (
    <div className="flex h-full flex-col">
      <div role="group" aria-label="Files" className="flex shrink-0 gap-1 border-b border-border px-2 py-1">
        {(["html", "css", "js"] as Pane[]).map((p) => (
          <button
            key={p}
            type="button"
            aria-pressed={pane === p}
            onClick={() => setPane(p)}
            className={`rounded-md px-3 py-1 font-mono text-xs ${pane === p ? "bg-accent text-accent-contrast" : "text-muted hover:text-text"}`}
          >
            {LABEL[p]}
          </button>
        ))}
      </div>
      <div className="min-h-0 flex-1">
        <CodeEditor
          path={`${path}.${pane}`}
          language={pane}
          value={{ html, css, js }[pane]}
          fontSize={fontSize}
          onChange={(value) => onChange(pane, value)}
          onRun={onRun}
          apiRef={apiRef}
        />
      </div>
    </div>
  );
}
