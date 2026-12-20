"use client";

import Editor, { loader, type BeforeMount, type OnMount } from "@monaco-editor/react";
import type * as Monaco from "monaco-editor";
import { useEffect, useRef, useSyncExternalStore } from "react";
import { withBase } from "@/lib/base-path";

// Self-hosted copy (scripts/copy-monaco.mjs) — no CDN.
loader.config({ paths: { vs: withBase("/monaco/vs") } });

export interface EditorApi {
  /** TypeScript diagnostics for the current model: [code, message, line][] */
  diagnostics(): Promise<{ code: number; message: string; line: number }[]>;
  markError(line: number | null, message?: string): void;
  focus(): void;
}

interface Props {
  path: string;
  language: "js" | "ts";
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

  // Monaco ≥ 0.55 exposes the TS API as `monaco.typescript` (was `monaco.languages.typescript`).
  const tsApi = (monaco as unknown as { typescript: typeof Monaco.typescript }).typescript;
  const compilerOptions: Monaco.typescript.CompilerOptions = {
    target: tsApi.ScriptTarget.ES2020,
    module: tsApi.ModuleKind.ESNext,
    moduleResolution: tsApi.ModuleResolutionKind.NodeJs,
    strict: true,
    allowNonTsExtensions: true,
    noEmit: true,
    // Treat every model as a module: top-level `const name` must not clash with lib.dom globals
    // or with other open snippets.
    moduleDetection: 3, // ts.ModuleDetectionKind.Force
    lib: ["es2023", "dom"],
  };
  tsApi.typescriptDefaults.setCompilerOptions(compilerOptions);
  tsApi.javascriptDefaults.setCompilerOptions({ ...compilerOptions, allowJs: true, checkJs: false });
  // Lesson JS is untyped; only report syntax errors there.
  tsApi.javascriptDefaults.setDiagnosticsOptions({ noSemanticValidation: true, noSyntaxValidation: false });
  tsApi.typescriptDefaults.addExtraLib(
    "declare function require(id: string): any;\ndeclare var module: { exports: any };\ndeclare var exports: any;\n",
    "file:///sandbox-globals.d.ts",
  );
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

  // The textarea fallback has no type checker or markers.
  useEffect(() => {
    if (narrow) apiRef.current = { diagnostics: async () => [], markError: () => {}, focus: () => {} };
  }, [narrow, apiRef]);

  const onMount: OnMount = (editor, monaco) => {
    editorRef.current = editor;
    monacoRef.current = monaco;
    editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.Enter, () => onRunRef.current());
    apiRef.current = {
      async diagnostics() {
        const model = editor.getModel();
        if (!model || language !== "ts") return [];
        const tsApi = (monaco as unknown as { typescript: typeof Monaco.typescript }).typescript;
        const getWorker = await tsApi.getTypeScriptWorker();
        const worker = await getWorker(model.uri);
        const uri = model.uri.toString();
        const diags = [...(await worker.getSyntacticDiagnostics(uri)), ...(await worker.getSemanticDiagnostics(uri))];
        return diags.map((d) => ({
          code: d.code,
          message: typeof d.messageText === "string" ? d.messageText : d.messageText.messageText,
          line: d.start === undefined ? 0 : model.getPositionAt(d.start).lineNumber,
        }));
      },
      markError(line, message = "") {
        const model = editor.getModel();
        if (!model) return;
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
    return (
      <textarea
        aria-label="Code editor"
        spellCheck={false}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if ((e.ctrlKey || e.metaKey) && e.key === "Enter") onRun();
        }}
        style={{ fontSize }}
        className="h-full w-full resize-none bg-bg p-3 font-mono text-text outline-none"
      />
    );
  }

  return (
    <Editor
      path={path}
      language={language === "ts" ? "typescript" : "javascript"}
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
