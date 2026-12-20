/**
 * Compares a snippet's `// Output: …` comments with what it actually printed. The comments are
 * written for humans ("3  (because …)", "a / b", quoted strings), so matching is lenient: an
 * expected line counts as seen when any printed line equals one of its normalized readings.
 */

export interface ExpectedItem {
  text: string;
  matched: boolean;
}

export interface Comparison {
  items: ExpectedItem[];
  matched: number;
  total: number;
}

const norm = (s: string) =>
  s
    .replace(/[`'"]/g, "")
    .replace(/\s+/g, " ")
    .replace(/([[{(])\s+/g, "$1")
    .replace(/\s+([\]})])/g, "$1")
    .replace(/\s*;\s*$/, "")
    .trim();

/** Every way an expected comment might be read. */
export function readings(expected: string): string[][] {
  const base = expected.trim();
  const variants = new Set<string>([base]);
  // trailing explanation: "3  (0 + 1 forever)", "x — because", "x // note", "x ← note"
  variants.add(base.replace(/\s+\([^()]*\)\s*$/, ""));
  variants.add(base.replace(/\s+(—|--|←|<-|\/\/).*$/, ""));
  variants.add(base.replace(/\s+\([^()]*\)\s*$/, "").replace(/\s+(—|--|←|<-|\/\/).*$/, ""));
  const out: string[][] = [...variants].filter(Boolean).map((v) => [norm(v)]);
  // several outputs on one comment: "a / b", "a | b", "a, then b"
  for (const sep of [" / ", " | ", ", then ", " → ", " … ", " ... "]) {
    if (base.includes(sep)) out.push(base.split(sep).map((p) => norm(p.replace(/\s+\([^()]*\)\s*$/, ""))));
  }
  return out;
}

/**
 * @param printed one entry per console call (an entry may span several lines)
 */
export function compareOutput(expected: string[], printed: string[]): Comparison {
  // Compare against whole entries (multi-line objects collapse to one line) and their lines.
  const actual = printed.flatMap((p) => (p.includes("\n") ? [p, ...p.split("\n")] : [p])).map(norm);
  const used = new Set<number>();
  let cursor = 0;
  const findFrom = (target: string, from: number) => {
    for (let i = from; i < actual.length; i++) if (!used.has(i) && actual[i] === target) return i;
    // "Cannot convert…" vs "TypeError: Cannot convert…": accept a printed line ending with it
    if (target.length >= 8)
      for (let i = from; i < actual.length; i++) if (!used.has(i) && actual[i].endsWith(target)) return i;
    return -1;
  };
  const items = expected.map((text) => {
    for (const parts of readings(text)) {
      // match all parts in order, preferring after the cursor
      let at = cursor;
      const hits: number[] = [];
      for (const part of parts) {
        let i = findFrom(part, at);
        if (i === -1) i = findFrom(part, 0);
        if (i === -1) break;
        hits.push(i);
        at = i + 1;
      }
      if (hits.length === parts.length) {
        for (const h of hits) used.add(h);
        cursor = Math.max(cursor, hits[hits.length - 1] + 1);
        return { text, matched: true };
      }
    }
    return { text, matched: false };
  });
  const matched = items.filter((i) => i.matched).length;
  return { items, matched, total: items.length };
}
