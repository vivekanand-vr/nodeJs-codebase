/** Structural checks for the quiz banks. Execution and type checks live in scripts/verify-quiz.ts. */
import { BLANK, type QuizQuestion } from "./types.ts";

export const MIN_PER_LESSON = 3;
export const MIN_TOTAL = 400;

export function validateQuiz(all: QuizQuestion[], lessonKeys: string[]): string[] {
  const errors: string[] = [];
  const ids = new Set<string>();
  const prompts = new Set<string>();
  const perLesson = new Map(lessonKeys.map((k) => [k, 0]));
  for (const x of all) {
    const at = x.id;
    const fail = (m: string) => errors.push(`${at}: ${m}`);
    if (!/^qz-[a-z-]+-\d{3}$/.test(x.id)) fail("bad id");
    if (ids.has(x.id)) fail("duplicate id");
    ids.add(x.id);
    const signature = `${x.prompt}\n${x.code ?? ""}\n${x.options.join()}`;
    if (prompts.has(signature)) fail("duplicate question");
    prompts.add(signature);
    if (!perLesson.has(x.lesson)) fail(`unknown lesson "${x.lesson}"`);
    else perLesson.set(x.lesson, perLesson.get(x.lesson)! + 1);
    if (![1, 2, 3].includes(x.difficulty)) fail("difficulty must be 1, 2 or 3");
    if (!x.prompt.trim()) fail("empty prompt");
    if (!x.explanation.trim()) fail("an explanation is required");
    if (new Set(x.options).size !== x.options.length) fail("duplicate options");
    if (x.kind === "line") {
      const lines = x.code?.split("\n").length ?? 0;
      if (x.options.length) fail("a line question has no options");
      if (x.answer.length !== 1 || x.answer[0] < 1 || x.answer[0] > lines)
        fail("the answer must be a line of the code");
      continue;
    }
    if (x.answer.some((a) => a < 0 || a >= x.options.length)) fail("answer index out of range");
    if (x.kind === "single" || x.kind === "fill") {
      if (x.options.length < 3 || x.options.length > 5) fail("needs 3–5 options");
      if (x.answer.length !== 1) fail("needs exactly one answer");
    }
    if (x.kind === "fill" && x.code?.split(BLANK).length !== 2) fail(`the code needs exactly one ${BLANK} blank`);
    if (x.kind === "boolean" && (x.options.join() !== "True,False" || x.answer.length !== 1)) fail("bad true/false");
    if (x.kind === "multi" && (x.answer.length < 2 || x.answer.length >= x.options.length)) fail("needs 2+ correct and 1+ wrong options"); // prettier-ignore
    if (x.kind === "match" && (x.options.length < 3 || x.left?.length !== x.options.length)) fail("needs 3+ pairs");
  }
  for (const [lesson, n] of perLesson)
    if (n < MIN_PER_LESSON) errors.push(`lesson "${lesson}" has ${n} questions, needs at least ${MIN_PER_LESSON}`);
  if (all.length < MIN_TOTAL) errors.push(`${all.length} questions, needs at least ${MIN_TOTAL}`);
  return errors;
}
