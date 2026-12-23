"use client";
/** Ctrl/⌘ K: jump to any lesson, mode or setting (§9.9). */
import { useRouter } from "next/navigation";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { create } from "zustand";
import { Search } from "lucide-react";
import { withBase } from "@/lib/base-path";
import { NAV_ITEMS } from "@/lib/nav";
import { search, type PaletteItem } from "@/lib/palette";
import { useProgress } from "@/lib/progress/store";
import { applyThemePreference, type ThemePreference } from "@/lib/theme/theme-script";

export const usePalette = create<{ open: boolean; setOpen(open: boolean): void }>()((set) => ({
  open: false,
  setOpen: (open) => set({ open }),
}));

export function CommandPalette() {
  const { open, setOpen } = usePalette();
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.altKey || e.shiftKey || e.key.toLowerCase() !== "k") return;
      e.preventDefault();
      e.stopPropagation(); // the code editor uses Ctrl+K as a prefix
      const { open: isOpen, setOpen: set } = usePalette.getState();
      // never on top of another dialog
      if (isOpen || !document.querySelector("dialog[open]")) set(!isOpen);
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, []);

  useEffect(() => {
    const d = dialog.current!;
    if (open && !d.open) d.showModal();
    else if (!open && d.open) d.close();
  }, [open]);

  return (
    <dialog
      ref={dialog}
      aria-label="Command palette"
      onClose={() => setOpen(false)}
      onClick={(e) => e.target === e.currentTarget && setOpen(false)}
      className="mx-auto mt-[12vh] mb-auto w-[min(38rem,calc(100vw-2rem))] rounded-2xl border border-border bg-surface p-0 text-text shadow-lg backdrop:bg-black/50"
    >
      {open && <PaletteBody close={() => setOpen(false)} />}
    </dialog>
  );
}

function PaletteBody({ close }: { close(): void }) {
  const router = useRouter();
  const listId = useId();
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const [lessons, setLessons] = useState<PaletteItem[]>([]);
  const settings = useProgress((s) => s.profile.settings);
  const setSettings = useProgress((s) => s.setSettings);

  useEffect(() => {
    let live = true;
    fetch(withBase("/search.json"))
      .then((r) => r.json())
      .then((pages: PaletteItem[]) => live && setLessons(pages))
      .catch(() => {}); // pages and settings still work
    return () => {
      live = false;
    };
  }, []);

  const items = useMemo<PaletteItem[]>(
    () => [
      ...NAV_ITEMS.map((n) => ({ title: n.label, context: "Go to", href: n.href })),
      ...(["dark", "light", "system"] as ThemePreference[]).map((theme) => ({
        title: `Theme: ${theme}`,
        context: "Setting",
        run: () => void applyThemePreference(theme),
      })),
      {
        title: `Turn sounds ${settings.sound ? "off" : "on"}`,
        context: "Setting",
        run: () => setSettings({ sound: !settings.sound }),
      },
      {
        title: `Turn reduced motion ${settings.reducedMotion ? "off" : "on"}`,
        context: "Setting",
        run: () => setSettings({ reducedMotion: !settings.reducedMotion }),
      },
      ...lessons,
    ],
    [lessons, settings, setSettings],
  );
  const results = search(items, query);
  const current = Math.min(active, results.length - 1);

  const choose = (item: PaletteItem | undefined) => {
    if (!item) return;
    close();
    if (item.href) router.push(item.href);
    else item.run?.();
  };
  const move = (to: number) => {
    const next = (to + results.length) % results.length;
    setActive(next);
    document.getElementById(`${listId}-${next}`)?.scrollIntoView({ block: "nearest" });
  };

  return (
    <div className="flex max-h-[60vh] flex-col">
      <div className="flex items-center gap-3 border-b border-border px-4">
        <Search aria-hidden="true" className="size-4 text-muted" />
        <input
          autoFocus
          role="combobox"
          aria-label="Search lessons, pages and settings"
          aria-expanded="true"
          aria-controls={listId}
          aria-activedescendant={results.length ? `${listId}-${current}` : undefined}
          placeholder="Search lessons, pages and settings"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setActive(0);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              choose(results[current]);
            } else if (results.length && (e.key === "ArrowDown" || e.key === "ArrowUp")) {
              e.preventDefault();
              move(current + (e.key === "ArrowDown" ? 1 : -1));
            }
          }}
          className="w-full bg-transparent py-4 outline-none placeholder:text-muted"
        />
      </div>
      <ul id={listId} role="listbox" aria-label="Results" className="overflow-y-auto p-2">
        {results.map((item, i) => (
          <li
            key={`${item.href ?? ""}${item.title}`}
            id={`${listId}-${i}`}
            role="option"
            aria-selected={i === current}
            onPointerMove={() => setActive(i)}
            onClick={() => choose(item)}
            className={`flex cursor-pointer items-baseline gap-3 rounded-lg px-3 py-2 text-sm ${i === current ? "bg-accent text-accent-contrast" : ""}`}
          >
            <span className="min-w-0 truncate">{item.title}</span>
            <span className={`ml-auto shrink-0 text-xs ${i === current ? "" : "text-muted"}`}>{item.context}</span>
          </li>
        ))}
      </ul>
      {!results.length && (
        <p role="status" className="px-5 pb-5 text-sm text-muted">
          Nothing matches “{query}”.
        </p>
      )}
    </div>
  );
}
