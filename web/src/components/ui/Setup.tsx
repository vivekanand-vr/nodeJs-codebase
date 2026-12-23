"use client";
/** Building blocks of the round set-up pages (Guess the Output and Quiz). */
import type { ReactNode } from "react";

export const focusRing = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-text";

export function Step({
  n,
  title,
  aside,
  children,
}: {
  n: number;
  title: string;
  aside?: ReactNode;
  children: ReactNode;
}) {
  const id = `step-${n}`;
  return (
    <section aria-labelledby={id} className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <span
          aria-hidden="true"
          className="grid size-7 place-items-center rounded-full border border-accent font-mono text-sm text-accent-text"
        >
          {n}
        </span>
        <h2 id={id} className="text-lg font-semibold">
          {title}
        </h2>
        {aside && <div className="ml-auto flex items-center gap-3 text-sm text-muted">{aside}</div>}
      </div>
      {children}
    </section>
  );
}

/** A row of mutually exclusive options (difficulty, length). */
export function Segmented<T extends string | number>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
}) {
  return (
    <div className="flex flex-col gap-2">
      <span className="text-sm text-muted">{label}</span>
      <div role="radiogroup" aria-label={label} className="flex rounded-lg border border-border bg-surface p-1">
        {options.map((o) => (
          <button
            key={o.label}
            type="button"
            role="radio"
            aria-checked={value === o.value}
            onClick={() => onChange(o.value)}
            className={`flex-1 rounded-md px-3 py-1.5 text-sm font-medium transition ${focusRing} ${
              value === o.value ? "bg-accent text-accent-contrast" : "text-muted hover:text-text"
            }`}
          >
            {o.label}
          </button>
        ))}
      </div>
    </div>
  );
}
