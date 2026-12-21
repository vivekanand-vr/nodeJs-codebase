/**
 * A very small JavaScript tokenizer for showing question code: just enough to colour
 * comments, strings, numbers, keywords and calls. The real highlighter (Shiki) only runs at
 * build time, and a round needs to show any of 200 snippets in the browser.
 */
export type TokenKind = "comment" | "string" | "number" | "keyword" | "call" | "text";
export interface Token {
  kind: TokenKind;
  text: string;
}

const KEYWORDS =
  "const let var function return if else for while do break continue new class extends super this typeof instanceof in of try catch finally throw async await yield static get set import export default switch case null undefined true false void delete";

const RE = new RegExp(
  [
    String.raw`(\/\/[^\n]*|\/\*[\s\S]*?\*\/)`, // comment
    String.raw`("(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'|` + "`(?:\\\\.|[^`\\\\])*`)", // string
    String.raw`(\b0x[\da-f]+\b|\b\d[\d_]*(?:\.\d+)?(?:e[+-]?\d+)?n?\b)`, // number
    String.raw`(\b(?:${KEYWORDS.replaceAll(" ", "|")})\b)`, // keyword
    String.raw`(\b[A-Za-z_$][\w$]*(?=\())`, // call
  ].join("|"),
  "gi",
);
const KINDS: TokenKind[] = ["comment", "string", "number", "keyword", "call"];

export function tokenize(code: string): Token[] {
  const out: Token[] = [];
  let last = 0;
  const push = (kind: TokenKind, text: string) => {
    if (!text) return;
    const prev = out.at(-1);
    if (prev && prev.kind === kind) prev.text += text;
    else out.push({ kind, text });
  };
  for (const m of code.matchAll(RE)) {
    push("text", code.slice(last, m.index));
    const group = m.findIndex((v, i) => i > 0 && v !== undefined) - 1;
    // keywords are case-sensitive: `New` or `TRUE` are ordinary names
    const isKeyword = KINDS[group] === "keyword";
    push(isKeyword && !KEYWORDS.split(" ").includes(m[0]) ? "text" : KINDS[group], m[0]);
    last = (m.index ?? 0) + m[0].length;
  }
  push("text", code.slice(last));
  return out;
}
