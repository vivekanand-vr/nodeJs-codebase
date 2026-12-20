import type { Language } from "@/lib/content/types";
import { highlight } from "@/lib/highlight";
import { CopyButton } from "./CopyButton";

const LABEL: Record<Language, string> = { js: "JavaScript", ts: "TypeScript", tsx: "TSX", json: "JSON" };

/** Server component: highlighted at build time, only the copy button ships JS. */
export async function CodeBlock({ code, language, label }: { code: string; language: Language; label?: string }) {
  const html = await highlight(code, language);
  return (
    <figure className="code-block overflow-hidden rounded-xl border border-border bg-surface">
      <figcaption className="flex items-center justify-between border-b border-border bg-surface-2 px-4 py-2 font-mono text-xs text-muted">
        <span>{label ?? LABEL[language]}</span>
        <CopyButton text={code} />
      </figcaption>
      {/* Shiki output is generated from repo files at build time */}
      <div className="overflow-x-auto text-[13.5px] leading-relaxed" dangerouslySetInnerHTML={{ __html: html }} />
    </figure>
  );
}
