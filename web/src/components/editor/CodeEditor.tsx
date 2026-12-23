"use client";

import Editor, { type BeforeMount, type OnMount } from "@monaco-editor/react";
import type * as Monaco from "monaco-editor";
import { useEffect, useRef, useSyncExternalStore } from "react";
import { configureTs } from "@/lib/typecheck/monaco";
import { MobileEditor } from "./MobileEditor";

export interface EditorApi {
  markError(line: number | null, message?: string): void;
  focus(): void;
}

interface Props {
  path: string;
  language: "js" | "ts" | "html" | "css";
  value: string;
  fontSize: number;
  onChange(value: string): void;
  onRun(): void;
  apiRef: React.RefObject<EditorApi | null>;
}

/* ── theme ─────────────────────────────────────────────────────────────────── */

const subscribeTheme = (cb: () => void) => {
  const mo = new MutationObserver(cb);
  mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  return () => mo.disconnect();
};
const MONACO_ID = { js: "javascript", ts: "typescript", html: "html", css: "css" };

const getTheme = () => (document.documentElement.dataset.theme === "light" ? "jsm-light" : "jsm-dark");

const defineThemes: BeforeMount = (monaco) => {
  monaco.editor.defineTheme("jsm-dark", {
    base: "vs-dark",
    inherit: true,
    rules: [],
    colors: {
      "editor.background": "#0a0a0b",
      "editorCursor.foreground": "#e6ff00",
      "editor.lineHighlightBackground": "#141416",
      "editorLineNumber.activeForeground": "#e6ff00",
      "editor.selectionBackground": "#e6ff0033",
    },
  });
  monaco.editor.defineTheme("jsm-light", {
    base: "vs",
    inherit: true,
    rules: [],
    colors: {
      "editor.background": "#fffdf0",
      "editorCursor.foreground": "#7a6a00",
      "editor.lineHighlightBackground": "#fff8d6",
      "editorLineNumber.activeForeground": "#7a6a00",
      "editor.selectionBackground": "#ffe60066",
    },
  });

  configureTs(monaco);
};

/* ── mobile fallback ───────────────────────────────────────────────────────── */

const subscribeNarrow = (cb: () => void) => {
  const mq = window.matchMedia("(max-width: 767px), (pointer: coarse)");
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
};
const getNarrow = () => window.matchMedia("(max-width: 767px), (pointer: coarse)").matches;

export function CodeEditor({ path, language, value, fontSize, onChange, onRun, apiRef }: Props) {
  const theme = useSyncExternalStore(subscribeTheme, getTheme, () => "jsm-dark");
  const narrow = useSyncExternalStore(subscribeNarrow, getNarrow, () => false);
  const monacoRef = useRef<typeof Monaco | null>(null);
  const editorRef = useRef<Monaco.editor.IStandaloneCodeEditor | null>(null);
  const onRunRef = useRef(onRun);
  useEffect(() => {
    onRunRef.current = onRun;
  }, [onRun]);

  // Keep only the current model alive so script-style snippets never see each other's globals.
  useEffect(() => {
    const monaco = monacoRef.current;
    if (!monaco) return;
    for (const model of monaco.editor.getModels()) {
      if (model.uri.path !== `/${path}` && !model.uri.path.endsWith(".d.ts")) model.dispose();
    }
  }, [path]);

  // The textarea fallback has no markers.
  useEffect(() => {
    if (narrow) apiRef.current = { markError: () => {}, focus: () => {} };
  }, [narrow, apiRef]);

  const onMount: OnMount = (editor, monaco) => {
    editorRef.current = editor;
    monacoRef.current = monaco;
    editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.Enter, () => onRunRef.current());
    apiRef.current = {
      markError(line, message = "") {
        const model = editor.getModel();
        if (!model || !/script$/.test(model.getLanguageId())) return; // errors come from the JS pane
        monaco.editor.setModelMarkers(
          model,
          "sandbox",
          line && line <= model.getLineCount()
            ? [{ startLineNumber: line, endLineNumber: line, startColumn: 1, endColumn: model.getLineMaxColumn(line), message, severity: monaco.MarkerSeverity.Error }] // prettier-ignore
            : [],
        );
      },
      focus: () => editor.focus(),
    };
  };

  if (narrow) {
    return <MobileEditor value={value} fontSize={fontSize} onChange={onChange} onRun={onRun} />;
  }

  return (
    <Editor
      path={path}
      language={MONACO_ID[language]}
      value={value}
      theme={theme}
      beforeMount={defineThemes}
      onMount={onMount}
      onChange={(v) => onChange(v ?? "")}
      loading={<p className="p-3 font-mono text-xs text-muted">Loading editor…</p>}
      options={{
        fontSize,
        fontFamily: "var(--font-geist-mono), ui-monospace, monospace",
        minimap: { enabled: false },
        scrollBeyondLastLine: false,
        tabSize: 2,
        automaticLayout: true,
        wordWrap: "on",
        fixedOverflowWidgets: true,
        renderLineHighlight: "line",
        padding: { top: 8 },
      }}
    />
  );
}
