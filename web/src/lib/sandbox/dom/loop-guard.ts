/**
 * Stops infinite loops in page code. A worker can be killed from outside, but a sandboxed iframe
 * may share the page's thread, so every loop body checks how long the current turn has run.
 */
import { parse, type Node } from "acorn";

export const GUARD = "__loopGuard";

const LOOPS = new Set(["ForStatement", "WhileStatement", "DoWhileStatement", "ForInStatement", "ForOfStatement"]);

export class LoopTimeout extends Error {
  constructor(ms: number) {
    super(`Stopped: the code ran for over ${ms / 1000}s without pausing. Is there an infinite loop?`);
    this.name = "TimeoutError";
  }
}

/** Adds a guard call to every loop body. Keeps line numbers; returns code that doesn't parse unchanged. */
export function guardLoops(js: string): string {
  let ast: Node;
  try {
    ast = parse(js, {
      ecmaVersion: "latest",
      sourceType: "script",
      allowAwaitOutsideFunction: true,
      allowReturnOutsideFunction: true,
    });
  } catch {
    return js; // the harness reports the syntax error
  }
  const inserts: { at: number; text: string }[] = [];
  const visit = (value: unknown) => {
    if (Array.isArray(value)) return value.forEach(visit);
    if (!value || typeof value !== "object" || typeof (value as Node).type !== "string") return;
    const node = value as Node & { body?: Node };
    if (LOOPS.has(node.type)) {
      const body = node.body!;
      if (body.type === "BlockStatement") inserts.push({ at: body.start + 1, text: `${GUARD}();` });
      else inserts.push({ at: body.start, text: `{${GUARD}();` }, { at: body.end, text: "}" });
    }
    for (const child of Object.values(node)) visit(child);
  };
  visit(ast);
  // Equal positions only happen when nested unbraced loops end together, where the order is irrelevant.
  inserts.sort((a, b) => a.at - b.at);
  let out = "";
  let from = 0;
  for (const { at, text } of inserts) {
    out += js.slice(from, at) + text;
    from = at;
  }
  return out + js.slice(from);
}

/** The guard itself. A timer marks the start of each turn; while a loop runs, that timer can't. */
export function createGuard(limitMs = 2000) {
  let turn = performance.now();
  let calls = 0;
  setInterval(() => (turn = performance.now()), 100);
  return () => {
    if (++calls % 256 === 0 && performance.now() - turn > limitMs) throw new LoopTimeout(limitMs);
  };
}
