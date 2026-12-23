/** Playground scratch files: their shape, starters, and the "share via URL" encoding (§9.6). */
import LZString from "lz-string";

export type FileKind = "js" | "ts" | "node" | "web";
export const KINDS: { id: FileKind; label: string }[] = [
  { id: "js", label: "JavaScript" },
  { id: "ts", label: "TypeScript" },
  { id: "node", label: "Node.js" },
  { id: "web", label: "Web page" },
];

export interface ScratchFile {
  id: string;
  name: string;
  kind: FileKind;
  code: string;
  html: string;
  css: string;
}
export type FileContent = Omit<ScratchFile, "id">;

export const MAX_FILES = 50;
const MAX_CHARS = 200_000;

const STARTERS: Record<FileKind, Pick<ScratchFile, "code" | "html" | "css">> = {
  js: {
    code: 'const squares = [1, 2, 3].map((n) => n ** 2);\nconsole.log(squares);\n\nsetTimeout(() => console.log("timer"), 0);\nPromise.resolve().then(() => console.log("microtask"));\n',
    html: "",
    css: "",
  },
  ts: {
    code: 'interface User {\n  name: string;\n  age: number;\n}\n\nconst ada: User = { name: "Ada", age: 36 };\nconsole.log(ada);\n',
    html: "",
    css: "",
  },
  node: {
    code: 'const http = require("node:http");\n\nconst server = http.createServer((req, res) => {\n  res.setHeader("content-type", "application/json");\n  res.end(JSON.stringify({ method: req.method, url: req.url }));\n});\n\nserver.listen(3000, () => console.log("listening: send it a request from the Request tab"));\n',
    html: "",
    css: "",
  },
  web: {
    html: '<button id="add">Clicks: 0</button>\n',
    css: "button {\n  padding: 10px 16px;\n  border: 0;\n  border-radius: 8px;\n  background: #ffe600;\n  font-weight: 600;\n}\n",
    code: 'const button = document.querySelector("#add");\nlet clicks = 0;\n\nbutton.addEventListener("click", () => {\n  clicks++;\n  button.textContent = `Clicks: ${clicks}`;\n  console.log("click", clicks);\n});\n',
  },
};

export const starter = (kind: FileKind, name: string): FileContent => ({ name, kind, ...STARTERS[kind] });

/** "untitled", "untitled 2", … — a name no file has yet. */
export function freeName(files: { name: string }[], base = "untitled"): string {
  const taken = new Set(files.map((f) => f.name));
  for (let i = 1; ; i++) {
    const name = i === 1 ? base : `${base} ${i}`;
    if (!taken.has(name)) return name;
  }
}

/** Accepts anything (a shared link, old storage) and returns valid content or null. */
export function normalizeContent(raw: unknown): FileContent | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  if (!KINDS.some((k) => k.id === r.kind) || typeof r.code !== "string") return null;
  const html = typeof r.html === "string" ? r.html : "";
  const css = typeof r.css === "string" ? r.css : "";
  if (r.code.length + html.length + css.length > MAX_CHARS) return null;
  const name = typeof r.name === "string" && r.name.trim() ? r.name.trim().slice(0, 60) : "untitled";
  return { name, kind: r.kind as FileKind, code: r.code, html, css };
}

export function normalizeFiles(raw: unknown): ScratchFile[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  return raw.slice(0, MAX_FILES).flatMap((f) => {
    const content = normalizeContent(f);
    const id = (f as { id?: unknown })?.id;
    if (!content || typeof id !== "string" || seen.has(id)) return [];
    seen.add(id);
    return [{ id, ...content }];
  });
}

/* ── share via URL ─────────────────────────────────────────────────────────── */

const PREFIX = "#code=";

export function encodeShare({ name, kind, code, html, css }: FileContent): string {
  const data = kind === "web" ? { name, kind, code, html, css } : { name, kind, code };
  return PREFIX + LZString.compressToEncodedURIComponent(JSON.stringify(data));
}

/** The file in a shared link; undefined when the hash isn't one, null when it is damaged. */
export function decodeShare(hash: string): FileContent | null | undefined {
  if (!hash.startsWith(PREFIX)) return undefined;
  try {
    return normalizeContent(JSON.parse(LZString.decompressFromEncodedURIComponent(hash.slice(PREFIX.length))));
  } catch {
    return null;
  }
}

export const sameContent = (a: FileContent, b: FileContent) =>
  a.kind === b.kind && a.code === b.code && a.html === b.html && a.css === b.css;
