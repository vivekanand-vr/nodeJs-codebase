/**
 * The browser's type checker: Monaco's TypeScript worker. It needs no editor instance, so it also
 * works where the editor is a plain textarea (phones).
 */
import { loader } from "@monaco-editor/react";
import type * as Monaco from "monaco-editor";
import { withBase } from "@/lib/base-path";
import type { TypeDiagnostic } from "./program";

// Self-hosted copy (scripts/copy-monaco.mjs) — no CDN.
loader.config({ paths: { vs: withBase("/monaco/vs") } });

// Monaco ≥ 0.55 exposes the TS API as `monaco.typescript` (was `monaco.languages.typescript`).
const typescriptOf = (monaco: unknown) => (monaco as { typescript: typeof Monaco.typescript }).typescript;

const configured = new WeakSet<object>();

/** Compiler options shared by the editor and the grader (keep in step with challenges.test.ts). */
export function configureTs(monaco: unknown) {
  const tsApi = typescriptOf(monaco);
  if (configured.has(tsApi)) return; // changing options restarts the worker
  configured.add(tsApi);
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
    lib: ["lib.es2023.d.ts", "lib.dom.d.ts"],
  };
  tsApi.typescriptDefaults.setCompilerOptions(compilerOptions);
  tsApi.javascriptDefaults.setCompilerOptions({ ...compilerOptions, allowJs: true, checkJs: false });
  // Lesson JS is untyped; only report syntax errors there.
  tsApi.javascriptDefaults.setDiagnosticsOptions({ noSemanticValidation: true, noSyntaxValidation: false });
  tsApi.typescriptDefaults.addExtraLib(
    "declare function require(id: string): any;\ndeclare var module: { exports: any };\ndeclare var exports: any;\n",
    "file:///sandbox-globals.d.ts",
  );
}

/** The TS language mode registers lazily, after the first TS model appears. */
async function typescriptWorker(tsApi: typeof Monaco.typescript) {
  for (let tries = 0; ; tries++) {
    try {
      return await tsApi.getTypeScriptWorker();
    } catch (error) {
      if (tries >= 50) throw error;
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
  }
}

let checks = 0;

export async function checkTypes(source: string): Promise<TypeDiagnostic[]> {
  const monaco = await loader.init();
  configureTs(monaco);
  const uri = monaco.Uri.parse(`file:///type-check/${++checks}.ts`);
  const model = monaco.editor.createModel(source, "typescript", uri);
  try {
    const getWorker = await typescriptWorker(typescriptOf(monaco));
    const worker = await getWorker(uri);
    const name = uri.toString();
    const [syntactic, semantic] = [
      await worker.getSyntacticDiagnostics(name),
      await worker.getSemanticDiagnostics(name),
    ];
    return [...syntactic, ...semantic].map((d, i) => ({
      code: d.code,
      message: typeof d.messageText === "string" ? d.messageText : d.messageText.messageText,
      line: d.start === undefined ? 0 : model.getPositionAt(d.start).lineNumber,
      syntax: i < syntactic.length,
    }));
  } finally {
    model.dispose();
  }
}
