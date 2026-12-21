/** Structural checks for the Guess the Output banks. Execution checks live in scripts/verify-questions.ts. */
import { TOPIC_IDS, type GuessQuestion } from "./types.ts";

export const MIN_PER_TOPIC = 15;

export function validateQuestions(all: GuessQuestion[]): string[] {
  const errors: string[] = [];
  const ids = new Set<string>();
  const topicCount: Record<string, number> = {};
  for (const x of all) {
    const at = x.id || "(no id)";
    if (!/^go-[a-z-]+-\d{3}$/.test(x.id)) errors.push(`${at}: id must look like go-<topic>-001`);
    if (ids.has(x.id)) errors.push(`${at}: duplicate id`);
    ids.add(x.id);
    if (!(TOPIC_IDS as readonly string[]).includes(x.topic)) errors.push(`${at}: unknown topic "${x.topic}"`);
    topicCount[x.topic] = (topicCount[x.topic] ?? 0) + 1;
    if (![1, 2, 3].includes(x.difficulty)) errors.push(`${at}: difficulty must be 1, 2 or 3`);
    if (!x.code.trim()) errors.push(`${at}: empty code`);
    if (!x.explanation.trim()) errors.push(`${at}: an explanation is required`);
    if (x.options.length !== 4) errors.push(`${at}: needs exactly 4 options (has ${x.options.length})`);
    if (new Set(x.options).size !== x.options.length) errors.push(`${at}: duplicate options`);
    if (x.options.filter((o) => o === x.answer).length !== 1) errors.push(`${at}: the answer must be exactly one of the options`); // prettier-ignore
    if (x.options.some((o) => o.length > 200)) errors.push(`${at}: an option is too long to read at a glance`);
  }
  for (const t of TOPIC_IDS)
    if ((topicCount[t] ?? 0) < MIN_PER_TOPIC)
      errors.push(`topic "${t}" has ${topicCount[t] ?? 0} questions, needs at least ${MIN_PER_TOPIC}`);
  return errors;
}
