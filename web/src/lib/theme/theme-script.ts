import { THEME_STORAGE_KEY } from "@/lib/site";

export type ThemePreference = "dark" | "light" | "system";

/**
 * Runs inline in <head> BEFORE first paint (no theme flash). Resolves the stored preference
 * ("dark" | "light" | "system", default "system") and sets <html data-theme> + color-scheme.
 * Pattern from node_modules/next/dist/docs/app/guides/preventing-flash-before-hydration.md.
 */
export const themeInitScript = `(function(){try{
var p=localStorage.getItem(${JSON.stringify(THEME_STORAGE_KEY)})||"system";
var d=p==="dark"||(p==="system"&&window.matchMedia("(prefers-color-scheme: dark)").matches);
var r=document.documentElement;r.setAttribute("data-theme",d?"dark":"light");r.setAttribute("data-theme-pref",p);r.style.colorScheme=d?"dark":"light";
}catch(e){}})()`;

export function resolveTheme(pref: ThemePreference, systemPrefersDark: boolean): "dark" | "light" {
  return pref === "system" ? (systemPrefersDark ? "dark" : "light") : pref;
}

/** Apply + persist a preference from the client (used by the toggle). */
export function applyThemePreference(pref: ThemePreference) {
  const systemDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
  const theme = resolveTheme(pref, systemDark);
  const root = document.documentElement;
  root.setAttribute("data-theme", theme);
  root.setAttribute("data-theme-pref", pref);
  root.style.colorScheme = theme;
  try {
    localStorage.setItem(THEME_STORAGE_KEY, pref);
  } catch {
    /* storage unavailable (private mode / quota) — theme still applies for this visit */
  }
  return theme;
}
