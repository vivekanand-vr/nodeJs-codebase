"use client";
/** A light editor for phones and touch screens, where Monaco is slow and hard to use. */
import { useLayoutEffect, useRef } from "react";

const KEYS = ["{", "}", "(", ")", "[", "]", ";", ":", "=", "=>", "'", '"', "`", "<", ">", "/", "+", "!", "&&", "||"];

export function MobileEditor({
  value,
  fontSize,
  onChange,
  onRun,
}: {
  value: string;
  fontSize: number;
  onChange(value: string): void;
  onRun(): void;
}) {
  const area = useRef<HTMLTextAreaElement>(null);
  const caret = useRef<number | null>(null);

  // React moves the caret to the end when we set the value ourselves; put it back
  useLayoutEffect(() => {
    if (caret.current === null) return;
    area.current?.setSelectionRange(caret.current, caret.current);
    caret.current = null;
  }, [value]);

  const insert = (text: string) => {
    const el = area.current;
    if (!el) return;
    el.focus();
    caret.current = el.selectionStart + text.length;
    onChange(value.slice(0, el.selectionStart) + text + value.slice(el.selectionEnd));
  };

  return (
    <div className="flex h-full flex-col bg-bg">
      <textarea
        ref={area}
        aria-label="Code editor"
        spellCheck={false}
        autoCapitalize="off"
        autoCorrect="off"
        autoComplete="off"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key !== "Enter" || e.nativeEvent.isComposing) return;
          if (e.ctrlKey || e.metaKey) return onRun();
          // keep the indentation of the current line, one step deeper after an opening bracket
          const line = value.slice(value.lastIndexOf("\n", e.currentTarget.selectionStart - 1) + 1, e.currentTarget.selectionStart); // prettier-ignore
          const indent = line.match(/^\s*/)![0] + (/[{([]\s*$/.test(line) ? "  " : "");
          if (!indent) return;
          e.preventDefault();
          insert(`\n${indent}`);
        }}
        style={{ fontSize: Math.max(fontSize, 16) }} // below 16px iOS zooms the page on focus
        className="min-h-0 w-full flex-1 resize-none bg-bg p-3 font-mono text-text outline-none"
      />
      <div
        role="toolbar"
        aria-label="Symbols"
        className="flex shrink-0 gap-1 overflow-x-auto border-t border-border bg-surface p-1.5"
      >
        <button type="button" onClick={() => insert("  ")} className="rounded bg-surface-2 px-3 py-1.5 text-xs">
          Tab
        </button>
        {KEYS.map((k) => (
          <button
            key={k}
            type="button"
            onClick={() => insert(k)}
            className="min-w-8 rounded bg-surface-2 px-2 py-1.5 font-mono text-sm"
          >
            {k}
          </button>
        ))}
      </div>
    </div>
  );
}
