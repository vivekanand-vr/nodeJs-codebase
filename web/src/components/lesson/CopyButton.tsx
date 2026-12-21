"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";

export function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setCopied(true);
          setTimeout(() => setCopied(false), 1500);
        } catch {
          /* clipboard blocked (insecure context / permissions) — nothing to do */
        }
      }}
      className="rounded px-2 py-0.5 text-xs text-muted transition hover:bg-surface hover:text-text focus-visible:outline-2 focus-visible:outline-accent-text"
      aria-label={copied ? "Copied" : "Copy code"}
    >
      <span aria-live="polite" className="inline-flex items-center gap-1">
        {copied ? <Check aria-hidden="true" className="size-3.5" /> : <Copy aria-hidden="true" className="size-3.5" />}
        {copied ? "Copied" : "Copy"}
      </span>
    </button>
  );
}
