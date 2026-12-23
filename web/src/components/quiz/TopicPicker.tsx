"use client";
/** The topic-by-topic scope picker, in a modal so the quiz settings stay on screen. */
import { useEffect, useRef } from "react";
import { Check, X } from "lucide-react";
import { focusRing } from "@/components/ui/Setup";

export interface ScopeTrack {
  id: string;
  title: string;
  modules: { id: string; title: string }[];
}

export const moduleTitle = (title: string) => title.replace(/`/g, "");

export function TopicPicker({
  open,
  tracks,
  selected,
  onToggle,
  onClear,
  onClose,
  summary,
}: {
  open: boolean;
  tracks: ScopeTrack[];
  selected: string[];
  onToggle: (moduleIds: string[]) => void;
  onClear: () => void;
  onClose: () => void;
  /** what the current selection adds up to */
  summary: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    if (open && !dialog.open) dialog.showModal();
    else if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-labelledby="topic-picker-h"
      onClose={onClose}
      // a click on the backdrop lands on the dialog itself
      onClick={(e) => e.target === e.currentTarget && onClose()}
      className="m-auto w-[min(46rem,calc(100vw-2rem))] rounded-2xl border border-border bg-surface p-0 text-text shadow-lg backdrop:bg-black/50"
    >
      <div className="flex max-h-[min(40rem,calc(100dvh-4rem))] flex-col">
        <header className="flex items-center gap-3 border-b border-border px-5 py-4">
          <h2 id="topic-picker-h" className="text-lg font-semibold">
            Choose topics
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className={`ml-auto rounded-lg p-1 text-muted hover:text-text ${focusRing}`}
          >
            <X aria-hidden="true" className="size-5" />
          </button>
        </header>

        <div className="flex flex-col gap-5 overflow-y-auto px-5 py-4">
          {tracks.map((t) => {
            const ids = t.modules.map((m) => m.id);
            const picked = ids.filter((i) => selected.includes(i)).length;
            return (
              <fieldset key={t.id} className="flex flex-col gap-2.5">
                <legend className="sr-only">{t.title}</legend>
                <div className="flex items-baseline gap-3">
                  <span className="font-semibold">{t.title}</span>
                  <button
                    type="button"
                    onClick={() => onToggle(ids)}
                    className={`ml-auto text-sm text-accent-text hover:underline ${focusRing}`}
                  >
                    {picked === ids.length ? "Clear track" : "Select all"}
                  </button>
                </div>
                <div className="flex flex-wrap gap-2">
                  {t.modules.map((m) => {
                    const on = selected.includes(m.id);
                    return (
                      <button
                        key={m.id}
                        type="button"
                        aria-pressed={on}
                        onClick={() => onToggle([m.id])}
                        className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-sm ${focusRing} ${
                          on ? "border-accent bg-accent/15" : "border-border text-muted hover:text-text"
                        }`}
                      >
                        {on && <Check aria-hidden="true" className="size-3" strokeWidth={3} />}
                        {moduleTitle(m.title)}
                      </button>
                    );
                  })}
                </div>
              </fieldset>
            );
          })}
        </div>

        <footer className="flex flex-wrap items-center gap-3 border-t border-border px-5 py-3 text-sm">
          <span aria-live="polite" className="text-muted">
            {summary}
          </span>
          <button
            type="button"
            onClick={onClear}
            disabled={!selected.length}
            className={`ml-auto text-accent-text hover:underline disabled:text-muted disabled:no-underline ${focusRing}`}
          >
            Clear all
          </button>
          <button
            type="button"
            onClick={onClose}
            className={`rounded-lg bg-accent px-4 py-2 font-semibold text-accent-contrast hover:brightness-95 ${focusRing}`}
          >
            Done
          </button>
        </footer>
      </div>
    </dialog>
  );
}
