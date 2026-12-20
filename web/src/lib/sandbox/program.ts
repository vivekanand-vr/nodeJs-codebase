/** Helpers for section programs (SectionRun) on the client. */
import type { SectionRun } from "@/lib/content/types";

/**
 * Readable code for the editor: the program without the blanked-out gaps. Keeps the snippet's
 * own blank lines, and one blank line between borrowed blocks.
 */
export function editorCode(run: SectionRun): string {
  const out: string[] = [];
  let gap = false;
  run.program.split("\n").forEach((line, i) => {
    const n = i + 1;
    const inSnippet = n >= run.start && n <= run.end;
    if (!line.trim() && !inSnippet) {
      gap = true;
      return;
    }
    if (gap && out.length && out[out.length - 1].trim()) out.push("");
    gap = false;
    out.push(line);
  });
  return out.join("\n").trim() + "\n";
}

/** Where a program line is, from the reader's point of view. */
export function describeLine(run: SectionRun, line: number | null): string | null {
  if (line === null) return null;
  if (line >= run.start && line <= run.end) return `line ${line - run.start + 1} of this snippet`;
  return `line ${line} of the lesson file`;
}
