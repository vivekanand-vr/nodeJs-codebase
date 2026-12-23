/**
 * Parse a lesson code file (Module_* house style) into theory + numbered sections.
 *
 *   /* header comment: "CH 01 - Title", then THEORY / KEY POINTS blocks *\/
 *   // ─── 1. Section title ─────     ← may be indented (sections inside `async function main()`)
 *   …code…
 *   /* CONCLUSION / KEY TAKEAWAYS *\/   ← optional trailing comment
 *
 * Pure and dependency-free: used by scripts/extract-lessons.ts (run with Node type stripping)
 * and by unit tests. Keep to erasable TypeScript syntax (no enums / parameter properties).
 */
import type { ParsedFile, ParsedSection, TheoryBlock, TheoryChunk } from "./types.ts";

export const SECTION_RE = /^[ \t]*\/\/ ─── (\d+)\. (.*?)[ \t]*─+[ \t]*$/;
const RULE_RE = /^[=─━\-_~*]{4,}$/;
const TABLE_RE = /^[┌│├└╔║╠╚╭╰┬┴┼|]/;
const LIST_RE = /^([ \t]*)([-•*]|->|→|\d+[.)])[ \t]+(.*)$/;
const CONCLUSION_RE = /CONCLUSION|TAKEAWAYS|SUMMARY/i;

/* ── small helpers ──────────────────────────────────────────────────────────── */

const indentOf = (line: string) => line.match(/^[ \t]*/)![0].replace(/\t/g, "  ").length;

export function dedent(text: string): string {
  const lines = text.split("\n");
  while (lines.length && !lines[0].trim()) lines.shift();
  while (lines.length && !lines[lines.length - 1].trim()) lines.pop();
  const min = Math.min(...lines.filter((l) => l.trim()).map(indentOf));
  return lines
    .map((l) => l.replace(/\t/g, "  ").slice(Number.isFinite(min) ? min : 0))
    .join("\n")
    .replace(/[ \t]+$/gm, "");
}

const ACRONYMS = new Set(
  "JS JSON DOM API APIS HTTP HTTPS CSS HTML URL URLS TS CORS CSRF XSS CSP ESM CJS NAN OWASP JWT SQL NOSQL IEEE UTC ID IDS IIFE TDZ I/O IO CPU GC UI SPA SSR LCP INP CLS FID ASI BOM UTF HOF HOFS OOP REST CRUD OS TTL LRU V8 AJAX DI IOC ES5 ES6 TLA FP SRP DRY KISS UUID MIME TCP TLS DNS CDN PWA SW RSC SEO WCAG ARIA AA AAA SVG FIFO LIFO RAM YAML CLI NPM NVM PNPM CI CD AST VM REPL WASM".split(
    " ",
  ),
);
const SMALL = new Set("a an and as at by for from in into of on or the to vs via with".split(" "));

/** "MAP AND SET ITERATORS" → "Map and Set Iterators"; leaves mixed-case words (typeof, valueOf()) alone. */
export function prettyTitle(title: string): string {
  return title
    .trim()
    .split(/(\s+)/)
    .map((word, i) => {
      if (/^\s+$/.test(word)) return word;
      const core = word.replace(/^[^\w]+|[^\w]+$/g, "");
      if (!core || /[a-z]/.test(core) || !/[A-Z]/.test(core)) return word; // already mixed case / symbols
      const upper = core.toUpperCase();
      if (ACRONYMS.has(upper) || /\d/.test(core)) return word;
      const lower = core.toLowerCase();
      const next = i > 0 && SMALL.has(lower) ? lower : lower[0].toUpperCase() + lower.slice(1);
      return word.replace(core, next);
    })
    .join("");
}

/* ── comment → theory blocks ────────────────────────────────────────────────── */

/** Strip comment syntax ("/*", " * ", "*\/", "// ") while keeping relative indentation. */
function commentLines(comment: string): string[] {
  return comment
    .split("\n")
    .map((l) =>
      l
        .replace(/^\s*\/\*+/, "")
        .replace(/\*+\/\s*$/, "")
        .replace(/^\s*\*(?!\/)\s?/, "")
        .replace(/^\s*\/\/ ?/, "")
        .replace(/\s+$/, ""),
    )
    .filter((l) => !RULE_RE.test(l.trim()));
}

function headingOf(line: string): { heading: string; inline: string } | null {
  const t = line.trim();
  if (!t || t.length > 80 || TABLE_RE.test(t) || LIST_RE.test(line)) return null;
  const strip = (s: string) =>
    s
      .replace(/\([^)]*\)/g, "")
      .replace(/`[^`]*`/g, "")
      .trim();
  const isCapsLabel = (s: string) => {
    const core = strip(s);
    if (core.length < 3 || !/[A-Z]{2,}/.test(core) || !/^[A-Za-z0-9 &/,'’.\-—+?<>=!|#"]+$/.test(core)) return false;
    const words = core.split(/\s+/);
    // allow ONE short mixed-case token in a longer caps label: "TWO WAYS TO CHECK FOR NaN"
    const mixed = words.filter((w) => /[a-z]/.test(w));
    return (
      words.length <= 10 && (mixed.length === 0 || (words.length >= 3 && mixed.length === 1 && mixed[0].length <= 5))
    );
  };
  // "MAPPED TYPES — loop over keys to build a new object type" → caps label + em-dash description
  const dashed = t.match(/^(.+?)\s+—\s+(.+?):?$/);
  if (dashed && isCapsLabel(dashed[1]) && strip(dashed[1]).split(/\s+/).length >= 2 && !/[.;]$/.test(t))
    return { heading: t.replace(/:$/, ""), inline: "" };
  const colon = t.match(/^([^:]+?):\s*(.*)$/);
  if (colon && isCapsLabel(colon[1])) return { heading: colon[1].trim(), inline: colon[2] };
  if (!colon && isCapsLabel(t) && (t.match(/[A-Z]/g) ?? []).length >= 4)
    return { heading: t.replace(/:$/, ""), inline: "" };
  return null;
}

/** Markdown image syntax, so the path is also clickable in an editor. */
const DIAGRAM_RE = /^!\[([^\]]+)\]\([^)]*diagrams\/([\w-]+)\.svg\)$/;

function toChunks(rawLines: string[]): TheoryChunk[] {
  const lines = [...rawLines];
  while (lines.length && !lines[0].trim()) lines.shift();
  while (lines.length && !lines[lines.length - 1].trim()) lines.pop();
  if (!lines.length) return [];
  const base = Math.min(...lines.filter((l) => l.trim()).map(indentOf));

  const chunks: TheoryChunk[] = [];
  let para: string[] = [];
  let pre: string[] = [];
  let table: string[] = [];
  type ListState = { ordered: boolean; indent: number; items: { text: string; sub: string[] }[] };
  const st: { list: ListState | null } = { list: null };

  const flushPara = () => {
    if (para.length) chunks.push({ type: "p", text: para.join(" ") });
    para = [];
  };
  const flushPre = () => {
    if (pre.length) chunks.push({ type: "pre", text: dedent(pre.join("\n")) });
    pre = [];
  };
  const flushTable = () => {
    if (table.length) chunks.push({ type: "table", text: dedent(table.join("\n")) });
    table = [];
  };
  const flushList = () => {
    if (st.list) chunks.push({ type: "list", ordered: st.list.ordered, items: st.list.items });
    st.list = null;
  };
  const flushAll = () => (flushPara(), flushPre(), flushTable(), flushList());

  for (const line of lines) {
    const t = line.trim();
    const indent = indentOf(line);

    if (!t) {
      flushPara();
      flushPre();
      flushTable();
      flushList();
      continue;
    }
    const diagram = DIAGRAM_RE.exec(t);
    if (diagram) {
      flushAll();
      chunks.push({ type: "diagram", alt: diagram[1], name: diagram[2] });
      continue;
    }
    if (TABLE_RE.test(t)) {
      flushPara();
      flushPre();
      flushList();
      table.push(line);
      continue;
    }
    flushTable();

    const item = line.match(LIST_RE);
    if (item) {
      flushPara();
      flushPre();
      const ordered = /\d/.test(item[2]);
      const current: ListState | null = st.list;
      if (current && indent > current.indent + 1 && current.items.length) {
        current.items[current.items.length - 1].sub.push(item[3]);
      } else {
        if (!current || current.ordered !== ordered || Math.abs(indent - current.indent) > 1) {
          flushList();
          st.list = { ordered, indent, items: [] };
        }
        st.list!.items.push({ text: item[3], sub: [] });
      }
      continue;
    }
    const open: ListState | null = st.list;
    if (open && indent > open.indent) {
      // continuation of the last item (or its last sub-item)
      const last = open.items[open.items.length - 1];
      if (last.sub.length) last.sub[last.sub.length - 1] += " " + t;
      else last.text += " " + t;
      continue;
    }
    flushList();

    if (indent >= base + 2) {
      flushPara();
      pre.push(line);
      continue;
    }
    flushPre();
    para.push(t);
  }
  flushAll();

  // Box diagrams often alternate boxes and arrow lines ("↓ when the stack empties") → one diagram.
  const merged: TheoryChunk[] = [];
  for (const chunk of chunks) {
    const prev = merged[merged.length - 1];
    const diagramish = (c: TheoryChunk): c is { type: "table" | "pre"; text: string } =>
      c.type === "table" || (c.type === "pre" && /^[\s↓↑→←|▼▲]/.test(c.text));
    if (prev && diagramish(prev) && diagramish(chunk) && (prev.type === "table" || chunk.type === "table")) {
      merged[merged.length - 1] = { type: "table", text: `${prev.text}\n${chunk.text}` };
    } else merged.push(chunk);
  }
  return merged;
}

export function parseTheory(lines: string[]): TheoryBlock[] {
  const blocks: { heading: string | null; lines: string[] }[] = [];
  let current: { heading: string | null; lines: string[] } = { heading: null, lines: [] };
  for (const line of lines) {
    const h = headingOf(line);
    if (h) {
      blocks.push(current);
      current = { heading: h.heading, lines: h.inline ? [" ".repeat(indentOf(line)) + h.inline] : [] };
    } else {
      current.lines.push(line);
    }
  }
  blocks.push(current);
  return blocks
    .map((b) => ({ heading: b.heading, chunks: toChunks(b.lines) }))
    .filter((b) => b.chunks.length || b.heading);
}

/* ── title line ─────────────────────────────────────────────────────────────── */

function parseTitle(line: string): { chapter: string | null; title: string } {
  const t = line.trim().replace(/[=─\s]+$/, "");
  const ch = t.match(/^(CH\s*\d+)\s*[-—–:]+\s*(.+)$/i);
  if (ch) return { chapter: ch[1].toUpperCase().replace(/\s+/, " "), title: prettyTitle(ch[2]) };
  const file = t.match(/File\s+\d+\s*:\s*(.+)$/i); // "JavaScript Interview Practice - File 1: Closures & Scope"
  if (file) return { chapter: null, title: file[1].trim() };
  return { chapter: null, title: prettyTitle(t) };
}

/* ── main entry ─────────────────────────────────────────────────────────────── */

const OUTPUT_RE = /\/\/\s*Output\s*:\s*(.*)$/;

/**
 * The `// Output: …` comments of a section, in order. `// Output:` alone takes the following
 * `//` comment lines as a multi-line output.
 */
export function expectedOutputs(code: string): string[] {
  const out: string[] = [];
  const lines = code.split("\n");
  for (let i = 0; i < lines.length; i++) {
    const m = lines[i].match(OUTPUT_RE);
    if (!m) continue;
    if (m[1].trim()) {
      out.push(m[1].trim());
      continue;
    }
    while (i + 1 < lines.length && /^\s*\/\/\s?\S/.test(lines[i + 1]) && !OUTPUT_RE.test(lines[i + 1])) {
      out.push(lines[++i].replace(/^\s*\/\/\s?/, "").trimEnd());
    }
  }
  return out;
}

function toSection(s: { n: number; title: string; lines: string[] }): ParsedSection {
  const code = dedent(s.lines.join("\n"));
  return { n: s.n, title: s.title, code, expected: expectedOutputs(code) };
}

export function parseLessonSource(source: string): ParsedFile {
  let code = source.replace(/\r\n?/g, "\n").replace(/^#!.*\n/, "");
  const outputComments = (code.match(/\/\/\s*Output\b/g) ?? []).length;

  // 1) header: leading block comment, or a run of leading `//` lines framed by ==== rules
  let headerLines: string[] = [];
  const lead = code.match(/^\s*/)![0].length;
  if (code.startsWith("/*", lead)) {
    const end = code.indexOf("*/", lead);
    headerLines = commentLines(code.slice(lead, end + 2));
    code = code.slice(end + 2);
  } else if (/^\s*\/\/ ?={4,}/.test(code)) {
    const lines = code.split("\n");
    let i = 0;
    while (i < lines.length && /^\s*\/\//.test(lines[i]) && !SECTION_RE.test(lines[i])) i++;
    headerLines = commentLines(lines.slice(0, i).join("\n"));
    code = lines.slice(i).join("\n");
  }
  const firstText = headerLines.findIndex((l) => l.trim());
  const { chapter, title } = firstText >= 0 ? parseTitle(headerLines[firstText]) : { chapter: null, title: "" };
  const theory = firstText >= 0 ? parseTheory(headerLines.slice(firstText + 1)) : [];

  // 2) trailing conclusion comment
  let conclusion: TheoryBlock[] = [];
  const tail = code.replace(/(\s*export\s*\{\s*\}\s*;?)?\s*$/, "");
  if (tail.endsWith("*/")) {
    const start = tail.lastIndexOf("/*");
    const comment = tail.slice(start);
    if (start >= 0 && CONCLUSION_RE.test(comment.split("\n").slice(0, 4).join("\n"))) {
      const lines = commentLines(comment);
      const titleIdx = lines.findIndex((l) => CONCLUSION_RE.test(l));
      conclusion = parseTheory(lines.slice(titleIdx + 1));
      code = tail.slice(0, start);
    }
  }

  // 3) numbered sections
  const lines = code.split("\n").filter((l) => !/^\s*export\s*\{\s*\}\s*;?\s*$/.test(l));
  const sections: ParsedSection[] = [];
  const preambleLines: string[] = [];
  let current: { n: number; title: string; lines: string[] } | null = null;
  for (const line of lines) {
    const m = line.match(SECTION_RE);
    if (m) {
      if (current) sections.push(toSection(current));
      current = { n: Number(m[1]), title: prettyTitle(m[2]), lines: [] };
    } else if (current) current.lines.push(line);
    else preambleLines.push(line);
  }
  if (current) sections.push(toSection(current));

  return {
    chapter,
    title: title || null,
    theory,
    preamble: dedent(preambleLines.join("\n")),
    sections,
    conclusion,
    outputComments,
  };
}
