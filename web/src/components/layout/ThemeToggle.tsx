"use client";

import { useSyncExternalStore } from "react";
import { applyThemePreference, type ThemePreference } from "@/lib/theme/theme-script";
import { Monitor, Moon, Sun, type LucideIcon } from "lucide-react";

const ORDER: ThemePreference[] = ["system", "dark", "light"];
const LABEL: Record<ThemePreference, string> = { system: "System", dark: "Dark", light: "Light" };
const ICON: Record<ThemePreference, LucideIcon> = { system: Monitor, dark: Moon, light: Sun };

/**
 * The theme lives OUTSIDE React: on <html data-theme-pref> (set before first paint by the
 * inline script) and in the OS setting. useSyncExternalStore subscribes to both.
 */
function subscribe(onChange: () => void) {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme-pref"] });
  const mq = window.matchMedia("(prefers-color-scheme: dark)");
  const onSystemChange = () => getPreference() === "system" && applyThemePreference("system");
  mq.addEventListener("change", onSystemChange);
  return () => {
    observer.disconnect();
    mq.removeEventListener("change", onSystemChange);
  };
}
function getPreference(): ThemePreference {
  const p = document.documentElement.getAttribute("data-theme-pref");
  return p === "dark" || p === "light" ? p : "system";
}
const getServerPreference = (): ThemePreference | null => null; // unknown at build time

/** Cycles System → Dark → Light. */
export function ThemeToggle() {
  const pref = useSyncExternalStore(subscribe, getPreference, getServerPreference);
  const current = pref ?? "system";
  const next = ORDER[(ORDER.indexOf(current) + 1) % ORDER.length];
  const CurrentIcon = ICON[current];

  return (
    <button
      type="button"
      onClick={() => applyThemePreference(next)}
      className="inline-flex h-9 items-center gap-2 rounded-full border border-border bg-surface px-3 text-sm text-text transition hover:border-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-text"
      aria-label={`Theme: ${LABEL[current]}. Switch to ${LABEL[next]}`}
      data-testid="theme-toggle"
    >
      <CurrentIcon aria-hidden="true" className="size-4" />
      <span>{LABEL[current]}</span>
    </button>
  );
}
