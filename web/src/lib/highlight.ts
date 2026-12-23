import "server-only";
import { createHighlighter, type Highlighter } from "shiki";
import type { Language } from "./content/types";

/**
 * Build-time syntax highlighting (zero client JS). Each token carries both theme colours as
 * CSS variables (--shiki-light / --shiki-dark); globals.css picks one based on <html data-theme>.
 */
let highlighter: Promise<Highlighter> | null = null;

function getHighlighter() {
  highlighter ??= createHighlighter({
    themes: ["github-light", "github-dark"],
    langs: ["javascript", "typescript", "tsx", "json"],
  });
  return highlighter;
}

const LANG: Record<Language, string> = { js: "javascript", ts: "typescript", tsx: "tsx", json: "json" };

export async function highlight(code: string, language: Language): Promise<string> {
  const hl = await getHighlighter();
  return hl.codeToHtml(code, {
    lang: LANG[language],
    themes: { light: "github-light", dark: "github-dark" },
    defaultColor: false,
    colorReplacements: { "github-light": { "#e36209": "#b04a00" } }, // the theme's orange fails WCAG AA on white
  });
}
