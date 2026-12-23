/**
 * Runs one sandbox request: transpile → execute with a Node-like console → wait until no
 * timers are left → run challenge tests. Emits RunEvents. Environment-agnostic: the browser
 * worker (sandbox.worker.ts) and the Node runner (scripts/sandbox) both host it.
 *
 * Node semantics we keep on purpose: an uncaught error or unhandled rejection ends the run
 * (Node exits), and top-level code is sloppy-mode CommonJS-like (`this` is `{}`).
 */
import { transform } from "sucrase";
import { assert } from "./assert.ts";
import { createConsole, type ConsoleLine } from "./console.ts";
import type { InspectOptions } from "./format.ts";
import { createNodeRuntime, ProcessExit } from "./node/index.ts";
import type { ErrorKind, RunEvent, RunRequest, TestSpec } from "./protocol.ts";

export interface HarnessEnv {
  emit(event: RunEvent): void;
  /** Subscribe to unhandled promise rejections of this realm; returns an unsubscribe. */
  onUnhandledRejection(handler: (reason: unknown) => void): () => void;
  /** Errors thrown outside the harness's own calls, e.g. in event listeners (pages only). */
  onError?(handler: (error: unknown) => void): void;
  /** Rewrites the transpiled code before it runs; must keep line numbers. */
  instrument?(js: string): string;
  /** Is this error our own time limit rather than the program's? */
  isLimit?(error: unknown): boolean;
  /** Promise state lookup (see promises.ts); omit where tracking isn't installed. */
  promiseState?: InspectOptions["promiseState"];
}

export const SOURCE_URL = "user-code.js";
const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor as new (
  ...args: string[]
) => (...args: unknown[]) => Promise<unknown>;

const realSetTimeout = globalThis.setTimeout.bind(globalThis);
const realClearTimeout = globalThis.clearTimeout.bind(globalThis);
const realSetInterval = globalThis.setInterval.bind(globalThis);
const realClearInterval = globalThis.clearInterval.bind(globalThis);
const sleep = (ms: number) => new Promise<void>((r) => realSetTimeout(r, ms));

const PARAMS = [
  "console",
  "setTimeout",
  "clearTimeout",
  "setInterval",
  "clearInterval",
  "require",
  "module",
  "exports",
  "assert",
  "expectConsole",
  "process",
  "Buffer",
  "setImmediate",
  "clearImmediate",
  "__dirname",
  "__filename",
  "fetch",
  "global",
] as const;

/* ── transpile ─────────────────────────────────────────────────────────────── */

const MODULE_SYNTAX = /^\s*(import\s+[\w*{"']|import\s*\(|export\s)/m;

export class CompileError extends Error {
  line: number | null;
  constructor(message: string, line: number | null) {
    super(message);
    this.name = "SyntaxError";
    this.line = line;
  }
}

/** TS → JS and ESM → CJS-style, preserving line numbers. Also catches syntax errors with a line. */
export function transpile(code: string, language: "js" | "ts"): string {
  const transforms: ("typescript" | "imports")[] = [];
  if (language === "ts") transforms.push("typescript");
  if (MODULE_SYNTAX.test(code)) transforms.push("imports");
  try {
    const out = transform(code, { transforms, disableESTransforms: true, production: true }).code;
    // tsc's `strict` emits "use strict"; keep it on line 1 so line numbers don't move.
    return language === "ts" && !out.startsWith('"use strict"') ? `"use strict";${out}` : out;
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    const m = message.match(/\((\d+):(\d+)\)\s*$/);
    throw new CompileError(message.replace(/\s*\(\d+:\d+\)\s*$/, ""), m ? Number(m[1]) : null);
  }
}

/* ── stack → lines ─────────────────────────────────────────────────────────── */

let lineOffset: number | null = null;
/** How many lines the Function constructor puts before the body (engine-specific, usually 2). */
function bodyLineOffset(): number {
  if (lineOffset === null) {
    lineOffset = 2;
    try {
      new Function(...PARAMS, `throw new Error("probe");\n//# sourceURL=${SOURCE_URL}`)();
    } catch (e) {
      const m = (e as Error).stack?.match(/user-code\.js:(\d+)/);
      if (m) lineOffset = Number(m[1]) - 1;
    }
  }
  return lineOffset;
}

export interface Frame {
  fn: string | null;
  line: number;
}

/** User-code frames of an error, with lines relative to the submitted program (1-based). */
export function userFrames(stack: string | undefined): Frame[] {
  if (!stack) return [];
  const offset = bodyLineOffset();
  const frames: Frame[] = [];
  for (const raw of stack.split("\n")) {
    const m = raw.match(/user-code\.js:(\d+):\d+/);
    if (!m) continue;
    const v8 = raw.match(/^\s*at (?:async )?(.+?) \(/);
    const ff = raw.match(/^(.*?)@/);
    let fn = (v8?.[1] ?? ff?.[1] ?? "").trim() || null;
    if (fn && /^(eval|anonymous|Object\.<anonymous>|async\*?)$/.test(fn)) fn = null;
    const line = Number(m[1]) - offset;
    if (line >= 1) frames.push({ fn, line });
  }
  return frames;
}

const describeFrame = (f: Frame) => (f.fn ? `    at ${f.fn} (line ${f.line})` : `    at line ${f.line}`);

/* ── one execution context (the program, or one test) ─────────────────────── */

interface Context {
  console: ReturnType<typeof createConsole>;
  lines: ConsoleLine[];
  pending: Set<unknown>;
  stopped: boolean;
  /** unfinished `process.stdout.write` output, set on Node runs */
  takePartial?: () => string;
  failure: { kind: ErrorKind; error: unknown } | null;
  onFailure: (kind: ErrorKind, error: unknown) => void;
}

function inMuted(line: number, ranges: [number, number][]) {
  return ranges.some(([a, b]) => line >= a && line <= b);
}

function createContext(
  env: HarnessEnv,
  opts: { visible: boolean; mutedLines?: [number, number][]; maxLines: number },
  onFailure: (ctx: Context, kind: ErrorKind, error: unknown) => void,
): Context {
  const inspectOpts: InspectOptions = {
    promiseState: env.promiseState,
    errorFrames: (err) => userFrames(err.stack).map(describeFrame),
  };
  const muted = opts.mutedLines?.length ? opts.mutedLines : null;
  const ctx: Context = {
    lines: [],
    pending: new Set(),
    stopped: false,
    failure: null,
    onFailure: (kind, error) => onFailure(ctx, kind, error),
    console: createConsole((line) => {
      if (ctx.stopped) return;
      const partial = ctx.takePartial?.();
      if (partial) line = { ...line, text: partial + line.text };
      if (muted) {
        // Hide output whose call stack only touches setup/dependency lines.
        const frames = userFrames(new Error().stack);
        if (frames.length && frames.every((f) => inMuted(f.line, muted))) return;
      }
      ctx.lines.push(line);
      if (ctx.lines.length > opts.maxLines) {
        ctx.onFailure("limit", new RangeError(`Output limit reached (${opts.maxLines} lines) — stopped the run`));
        return;
      }
      if (opts.visible) env.emit({ type: "console", level: line.level, text: line.text });
    }, inspectOpts),
  };
  return ctx;
}

/** Timer functions that count what's pending and route callback errors to the context. */
function timersFor(ctx: Context) {
  const guard = (fn: unknown, args: unknown[]) => {
    if (ctx.stopped) return;
    try {
      if (typeof fn === "function") fn(...args);
    } catch (err) {
      ctx.onFailure("uncaught", err);
    }
  };
  return {
    setTimeout: (fn: unknown, ms?: number, ...args: unknown[]) => {
      const id = realSetTimeout(() => {
        ctx.pending.delete(id);
        guard(fn, args);
      }, ms);
      ctx.pending.add(id);
      return id;
    },
    clearTimeout: (id: unknown) => {
      ctx.pending.delete(id);
      realClearTimeout(id as number);
    },
    setInterval: (fn: unknown, ms?: number, ...args: unknown[]) => {
      const id = realSetInterval(() => guard(fn, args), ms);
      ctx.pending.add(id);
      return id;
    },
    clearInterval: (id: unknown) => {
      ctx.pending.delete(id);
      realClearInterval(id as number);
    },
    setImmediate: undefined,
  };
}

function stopContext(ctx: Context) {
  ctx.stopped = true;
  for (const id of ctx.pending) {
    realClearTimeout(id as number);
    realClearInterval(id as number);
  }
  ctx.pending.clear();
}

/** Resolves once nothing is scheduled (or the context stopped). */
async function idle(ctx: Context) {
  for (;;) {
    await sleep(0);
    if (ctx.stopped) return;
    if (ctx.pending.size === 0) {
      await sleep(1); // let late microtasks schedule more work
      if (ctx.pending.size === 0 || ctx.stopped) return;
    } else await sleep(4);
  }
}

/** Node gives programs these as globals, so their own `const process = …` must still compile. */
const SHADOWABLE = [
  "process",
  "Buffer",
  "setImmediate",
  "clearImmediate",
  "__dirname",
  "__filename",
  "fetch",
  "global",
  "assert",
  "expectConsole",
];

function compile(js: string) {
  const params: string[] = [...PARAMS];
  for (;;) {
    try {
      const fn = new AsyncFunction(...params, `${js}\n//# sourceURL=${SOURCE_URL}`);
      return { fn, params };
    } catch (error) {
      const message = error instanceof SyntaxError ? error.message : "";
      const clash = params.findIndex((p) => SHADOWABLE.includes(p) && new RegExp(`(['"])${p}\\1`).test(message));
      if (clash < 0) throw error;
      params.splice(clash, 1);
    }
  }
}

function moduleShims() {
  const exports = {};
  const mod = { exports };
  const require = (name: string) => {
    const err = new Error(`Cannot find module '${name}' — the browser sandbox has no Node modules`);
    (err as Error & { code: string }).code = "MODULE_NOT_FOUND";
    throw err;
  };
  return { module: mod, exports, require };
}

function errorInfo(error: unknown): { name: string; message: string; line: number | null } {
  if (error instanceof CompileError) return { name: "SyntaxError", message: error.message, line: error.line };
  if (error instanceof Error || (error && typeof error === "object" && "message" in error)) {
    const e = error as Error;
    const frames = userFrames(e.stack);
    return { name: e.name || "Error", message: String(e.message), line: frames[0]?.line ?? null };
  }
  return { name: "Uncaught", message: String(error), line: null };
}

/* ── entry ─────────────────────────────────────────────────────────────────── */

function nodeRuntimeFor(ctx: Context, env: HarnessEnv) {
  const t = timersFor(ctx);
  return createNodeRuntime({
    timers: {
      setTimeout: (fn, ms) => t.setTimeout(fn, ms),
      clearTimeout: t.clearTimeout,
      setInterval: (fn, ms) => t.setInterval(fn, ms),
      clearInterval: t.clearInterval,
      hold() {
        const token = {};
        ctx.pending.add(token);
        return () => void ctx.pending.delete(token);
      },
      stopped: () => ctx.stopped,
      fail: (error) => ctx.onFailure("uncaught", error),
    },
    print: (level, text) => ctx.console[level]("%s", text),
    inspect: { promiseState: env.promiseState },
    fetch: (...args) => globalThis.fetch(...args),
  });
}

/** Sends the requested HTTP calls to the server the program left listening. */
async function serve(req: RunRequest, env: HarnessEnv, ctx: Context, node: ReturnType<typeof createNodeRuntime>) {
  for (const request of req.requests ?? []) {
    if (ctx.stopped) return;
    let answered = false;
    node.arm();
    node.dispatch(request).then(
      (response) => {
        answered = true;
        env.emit({ type: "http", request, response });
      },
      () => {
        answered = true;
        env.emit({ type: "http", request, response: null, error: "No server is listening. Call listen() first." });
      },
    );
    await idle(ctx);
    if (!answered) env.emit({ type: "http", request, response: null, error: "The server never ended the response." });
  }
}

export async function execute(req: RunRequest, env: HarnessEnv): Promise<void> {
  const started = performance.now();
  const maxLines = req.maxLines ?? 1000;
  let js: string;
  let fn: ReturnType<typeof compile>;
  try {
    js = transpile(req.code, req.language);
    // Node wraps a module in a function of five arguments, and lessons print `arguments.length`
    if (req.node && !js.startsWith('"use strict"')) js = `arguments.length=5;${js}`;
    compile(js); // syntax errors must point at the learner's code, not the instrumented one
    if (env.instrument) js = env.instrument(js);
    fn = compile(js);
  } catch (error) {
    const info = errorInfo(
      error instanceof SyntaxError && !(error instanceof CompileError) ? new CompileError(error.message, null) : error,
    );
    env.emit({ type: "error", kind: "syntax", ...info });
    if (req.tests)
      for (const t of req.tests)
        env.emit({ type: "test", name: t.name, pass: false, message: "The code doesn't compile", hidden: !!t.hidden });
    env.emit({ type: "done", status: "error", ms: performance.now() - started });
    return;
  }

  let active: Context | null = null;
  let node: ReturnType<typeof createNodeRuntime> | null = null;
  const unsubscribe = env.onUnhandledRejection((reason) => {
    if (!node?.handle("unhandled", reason)) active?.onFailure("unhandled", reason);
  });

  /** Run `body` in a fresh context; resolves when it and everything it scheduled are done. */
  const runContext = async (
    ctx: Context,
    body: ReturnType<typeof compile>,
    extra: Partial<Record<(typeof PARAMS)[number], unknown>> = {},
  ) => {
    active = ctx;
    const t = timersFor(ctx);
    const runtime = (node = req.node ? nodeRuntimeFor(ctx, env) : null);
    ctx.takePartial = runtime?.takePartial;
    const shims = moduleShims();
    const host = globalThis as unknown as Record<string, unknown>;
    const values: Partial<Record<(typeof PARAMS)[number], unknown>> = {
      console: ctx.console,
      setTimeout: t.setTimeout,
      clearTimeout: t.clearTimeout,
      setInterval: t.setInterval,
      clearInterval: t.clearInterval,
      require: shims.require,
      module: shims.module,
      exports: shims.exports,
      process: host.process,
      Buffer: host.Buffer,
      setImmediate: host.setImmediate,
      clearImmediate: host.clearImmediate,
      __dirname: host.__dirname,
      __filename: host.__filename,
      fetch: (...args: Parameters<typeof fetch>) => globalThis.fetch(...args),
      global: globalThis,
      ...runtime?.globals,
      ...extra,
    };
    let settled = false;
    const finished = new Promise<void>((resolve) => {
      const check = () => (ctx.stopped || settled ? resolve() : realSetTimeout(check, 10));
      check();
    });
    // lessons read their own source through __filename
    (runtime?.globals.require("fs") as { writeFileSync(p: string, d: string): void })?.writeFileSync(runtime!.globals.__filename, req.code); // prettier-ignore
    runtime?.arm(); // process.nextTick callbacks go ahead of this turn's promise reactions
    const run = body.fn.call(
      shims.module.exports,
      ...body.params.map((name) => values[name as (typeof PARAMS)[number]]),
    );
    run.then(
      async () => {
        // a page may animate forever: call the run finished, and let the page live on
        await (req.dom ? Promise.race([idle(ctx), sleep(3000)]) : idle(ctx));
        if (runtime && ctx === program) await serve(req, env, ctx, runtime);
        if (!ctx.stopped) runtime?.exit();
        settled = true;
      },
      (err) => {
        ctx.onFailure("uncaught", err);
        settled = true;
      },
    );
    await finished;
    if (req.dom) return;
    stopContext(ctx);
    active = null;
  };

  // 1) the program itself — visible output
  let programFailed = false;
  const program = createContext(env, { visible: true, mutedLines: req.mutedLines, maxLines }, (ctx, kind, error) => {
    if (ctx.stopped) return;
    if (error instanceof ProcessExit) {
      node?.exit(error.code);
      programFailed ||= error.code !== 0;
      return stopContext(ctx);
    }
    if (kind === "uncaught" && node?.handle(kind, error)) return;
    programFailed = true;
    if (env.isLimit?.(error)) kind = "limit";
    env.emit({ type: "error", kind, ...errorInfo(error) });
    if (!req.dom || kind === "limit") stopContext(ctx); // an error in a browser doesn't end the page
  });
  env.onError?.((error) => program.onFailure("uncaught", error));
  await runContext(program, fn);

  // 2) tests — each re-runs the user's code with the test appended, output captured silently
  const tests: TestSpec[] = [...(req.tests ?? [])];
  for (const test of tests) {
    let failure: string | null = null;
    const ctx = createContext(env, { visible: false, maxLines }, (c, _kind, error) => {
      if (c.stopped) return;
      const info = errorInfo(error);
      failure = info.name === "AssertionError" ? info.message : `${info.name}: ${info.message}`;
      stopContext(c);
    });
    let body: ReturnType<typeof compile>;
    try {
      // own block: a test's locals never clash with the user's top-level names
      body = compile(`${js}\n;{\n${transpile(test.code, req.language)}\n}`);
    } catch (error) {
      env.emit({ type: "test", name: test.name, pass: false, message: `Test didn't compile: ${errorInfo(error).message}`, hidden: !!test.hidden }); // prettier-ignore
      continue;
    }
    const expectConsole = (expected: string[]) => {
      const actual = ctx.lines.map((l) => l.text.trimEnd());
      assert.deepEqual(actual, expected.map((l) => l.trimEnd()), `Expected the output\n${expected.join("\n")}\nbut got\n${actual.join("\n")}`); // prettier-ignore
    };
    await runContext(ctx, body, { assert, expectConsole });
    env.emit({ type: "test", name: test.name, pass: failure === null, ...(failure ? { message: failure } : {}), hidden: !!test.hidden }); // prettier-ignore
  }
  if (req.expectConsole) {
    const actual = program.lines.map((l) => l.text.trimEnd());
    const expected = req.expectConsole.map((l) => l.trimEnd());
    const pass = !programFailed && actual.length === expected.length && actual.every((l, i) => l === expected[i]);
    env.emit({ type: "test", name: "Prints the expected output", pass, ...(pass ? {} : { message: programFailed ? "The program threw before finishing" : "The output doesn't match yet" }), hidden: false }); // prettier-ignore
  }

  if (!req.dom) unsubscribe();
  env.emit({ type: "done", status: programFailed ? "error" : "ok", ms: performance.now() - started });
}
