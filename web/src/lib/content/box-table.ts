/**
 * Lesson comments draw tables with box characters. This reads them back into rows and cells so
 * the page can show real tables.
 */
export interface BoxTable {
  type: "table";
  header: string[] | null;
  rows: string[][];
}
export type Segment = BoxTable | { type: "text"; text: string };

const cellsOf = (line: string) =>
  line
    .trim()
    .replace(/^│|│$/g, "")
    .split("│")
    .map((c) => c.trim());

const unbalanced = (s: string) => s.split("(").length > s.split(")").length;

const join = (into: string[], cells: string[]) =>
  cells.forEach((c, i) => {
    if (c) into[i] = into[i] ? `${into[i]} ${c}` : c;
  });

/** A line continues the row above when it cannot start one of its own. */
const continues = (row: string[] | undefined, cells: string[]) =>
  !!row && (!cells[0] || cells.slice(1).every((c) => !c) || cells[0].startsWith("(") || unbalanced(row[0] ?? ""));

function toTable(lines: string[]): BoxTable {
  // groups of content lines, split at the ├───┤ rules
  const groups: string[][][] = [[]];
  for (const line of lines.slice(1, -1)) {
    if (line.trim().startsWith("├")) groups.push([]);
    else groups[groups.length - 1].push(cellsOf(line));
  }
  let header: string[] | null = null;
  if (groups.length > 1) {
    header = [];
    for (const cells of groups.shift()!) join(header, cells);
    header = Array.from(header, (c) => c ?? "");
  }
  const rows: string[][] = [];
  for (const group of groups) {
    let row: string[] | undefined;
    for (const cells of group) {
      if (continues(row, cells)) join(row!, cells);
      else rows.push((row = [...cells]));
    }
  }
  return { type: "table", header, rows: rows.map((r) => Array.from(r, (c) => c ?? "")) };
}

/** Splits a preformatted block into tables and the text around them; null when it has no table. */
export function parseBoxTables(text: string): Segment[] | null {
  const lines = text.split("\n");
  const out: Segment[] = [];
  let rest: string[] = [];
  let found = false;
  const flush = () => {
    if (rest.join("").trim()) out.push({ type: "text", text: rest.join("\n") });
    rest = [];
  };
  for (let i = 0; i < lines.length; i++) {
    const t = lines[i].trim();
    const end = /^┌[─┬]+┐$/.test(t) ? lines.findIndex((l, j) => j > i && /^└[─┴]+┘$/.test(l.trim())) : -1;
    const body = end > i ? lines.slice(i + 1, end) : [];
    // only a plain grid is a table: every line inside is a row or a horizontal rule
    if (body.length && body.every((l) => /^[│├]/.test(l.trim()))) {
      flush();
      out.push(toTable(lines.slice(i, end + 1)));
      found = true;
      i = end;
    } else rest.push(lines[i]);
  }
  flush();
  return found ? out : null;
}
