/**
 * The simulated Node runtime for one program: `require`, `process`, `Buffer`, timers and an
 * in-memory file system and network. Runs inside the sandbox worker (or a Node worker in tests).
 */
import { assert } from "../assert.ts";
import { formatLog, inspect, type InspectOptions } from "../format.ts";
import { Buffer } from "./buffer.ts";
import { createCrypto } from "./crypto.ts";
import { EventEmitter, on, once } from "./events.ts";
import { createExpress } from "./express.ts";
import { createFs } from "./fs.ts";
import { createHttp } from "./http.ts";
import { createLoop, type Timers } from "./loop.ts";
import { isNodeModule } from "./modules.ts";
import { createPath } from "./path.ts";
import { createStreams } from "./stream.ts";

export class ProcessExit extends Error {
  code: number;
  constructor(code: number) {
    super(`process.exit(${code})`);
    this.name = "ProcessExit";
    this.code = code;
  }
}

export interface RuntimeOptions {
  timers: Timers & { clearTimeout(id: unknown): void; setInterval(fn: () => void, ms?: number): unknown; clearInterval(id: unknown): void }; // prettier-ignore
  print(stream: "log" | "error", text: string): void;
  inspect: InspectOptions;
  fetch: typeof fetch;
}

const CWD = "/app";

export function createNodeRuntime({ timers, print, inspect: inspectOptions, fetch: realFetch }: RuntimeOptions) {
  const loop = createLoop(timers);
  const path = createPath(() => CWD);
  const streams = createStreams(loop);
  const fs = createFs(loop, (p) => path.resolve(p), streams, CWD);
  const http = createHttp(loop, streams);
  const express = createExpress(http);

  /* ── timers ───────────────────────────────────────────────────────────── */

  const timer = (start: (run: () => void, ms?: number) => unknown, stop: (id: unknown) => void) => {
    return (fn: (...a: unknown[]) => void, ms?: number, ...args: unknown[]) => {
      if (typeof fn !== "function") {
        throw Object.assign(new TypeError('The "callback" argument must be of type function'), { code: "ERR_INVALID_ARG_TYPE" }); // prettier-ignore
      }
      let release: (() => void) | null = null;
      const run = () => {
        loop.arm();
        fn(...args);
      };
      let id = start(run, ms);
      const handle = {
        ref() {
          release?.();
          release = null;
          return handle;
        },
        unref: () => {
          stop(id);
          // still fires while something else keeps the run alive
          id = globalThis.setTimeout(() => !timers.stopped() && run(), ms);
          return handle;
        },
        hasRef: () => true,
        refresh() {
          stop(id);
          id = start(run, ms);
          return handle;
        },
        close: () => stop(id),
        [Symbol.toPrimitive]: () => id as number,
        id: () => id,
      };
      return handle;
    };
  };
  const clear = (stop: (id: unknown) => void) => (handle: unknown) =>
    stop((handle as { id?: () => unknown })?.id?.() ?? handle);
  const setTimeout = timer(
    (run, ms) => timers.setTimeout(run, ms),
    (id) => timers.clearTimeout(id),
  );
  const setInterval = timer(
    (run, ms) => timers.setInterval(run, ms),
    (id) => timers.clearInterval(id),
  );
  const clearTimeout = clear(timers.clearTimeout);
  const clearInterval = clear(timers.clearInterval);

  const abortError = () => Object.assign(new Error("The operation was aborted"), { name: "AbortError", code: "ABORT_ERR" }); // prettier-ignore
  const sleep = <T>(ms?: number, value?: T, options: { signal?: AbortSignal } = {}) =>
    new Promise<T>((resolve, reject) => {
      if (options.signal?.aborted) return reject(abortError());
      const handle = setTimeout(() => resolve(value as T), ms);
      options.signal?.addEventListener("abort", () => {
        clearTimeout(handle);
        reject(abortError());
      });
    });
  const timersPromises = {
    setTimeout: sleep,
    setImmediate: <T>(value?: T) => new Promise<T>((r) => loop.setImmediate(() => r(value as T))),
    async *setInterval<T>(ms?: number, value?: T) {
      for (;;) yield await sleep(ms, value);
    },
  };

  /* ── process ──────────────────────────────────────────────────────────── */

  const started = performance.now();
  let partial = "";
  const stdout = (stream: "log" | "error") => ({
    isTTY: false,
    write(chunk: unknown, _encoding?: unknown, cb?: () => void) {
      const lines = (partial + String(chunk)).split("\n");
      const rest = lines.pop()!;
      partial = "";
      for (const line of lines) print(stream, line);
      partial = rest;
      if (cb) loop.nextTick(cb);
      return true;
    },
    on() {
      return this;
    },
    end() {},
  });
  const elapsed = () => BigInt(Math.round(performance.now() * 1e6));
  const hrtime = Object.assign(
    (prev?: [number, number]) => {
      const now = performance.now();
      let seconds = Math.floor(now / 1000);
      let nanos = Math.floor((now % 1000) * 1e6);
      if (prev) {
        seconds -= prev[0];
        nanos -= prev[1];
        if (nanos < 0) {
          seconds--;
          nanos += 1e9;
        }
      }
      return [seconds, nanos];
    },
    { bigint: elapsed },
  );
  const process = Object.assign(new EventEmitter(), {
    argv: ["/usr/local/bin/node", `${CWD}/index.js`],
    execArgv: [] as string[],
    // like Node's, the environment only holds strings
    env: new Proxy<Record<string, string>>(
      { NODE_ENV: "development", HOME: "/home/user", PATH: "/usr/local/bin:/usr/bin" },
      { set: (target, key, value) => Reflect.set(target, key, String(value)) },
    ),
    pid: 4242,
    ppid: 1,
    platform: "linux",
    arch: "x64",
    version: "v22.0.0",
    versions: { node: "22.0.0", uv: "1.48.0", v8: "12.4.254.21-node.33" },
    release: { name: "node", lts: "Jod" },
    title: "node",
    exitCode: undefined as number | undefined,
    cwd: () => CWD,
    exit(code = process.exitCode ?? 0): never {
      throw new ProcessExit(code);
    },
    nextTick: loop.nextTick,
    hrtime,
    uptime: () => (performance.now() - started) / 1000,
    memoryUsage: () => ({ rss: 41_000_000, heapTotal: 6_600_000, heapUsed: 4_200_000, external: 1_400_000, arrayBuffers: 16_000 }), // prettier-ignore
    cpuUsage: () => ({ user: Math.round((performance.now() - started) * 1000), system: 0 }),
    resourceUsage: () => ({ maxRSS: 40_000 }),
    emitWarning: (warning: string | Error) => print("error", `(node) Warning: ${typeof warning === "string" ? warning : warning.message}`), // prettier-ignore
    kill: () => true,
    stdout: stdout("log"),
    stderr: stdout("error"),
    stdin: Object.assign(new streams.Readable({ read() {} }), { isTTY: false }),
  });

  EventEmitter.warn = (warning) =>
    loop.nextTick(() => {
      if (process.listenerCount("warning")) process.emit("warning", warning);
      else print("error", `(node) ${warning.name}: ${warning.message}`);
    });

  /* ── util ─────────────────────────────────────────────────────────────── */

  const custom = Symbol.for("nodejs.util.promisify.custom");
  Object.assign(setTimeout, { [custom]: (ms: number, value: unknown) => sleep(ms, value) });
  const promisify = Object.assign(
    (fn: (...a: unknown[]) => void) => {
      const own = (fn as unknown as Record<symbol, unknown>)?.[custom];
      if (own) return own;
      if (typeof fn !== "function") {
        throw Object.assign(new TypeError('The "original" argument must be of type function'), { code: "ERR_INVALID_ARG_TYPE" }); // prettier-ignore
      }
      return function (this: unknown, ...args: unknown[]) {
        return new Promise((resolve, reject) => {
          fn.call(this, ...args, (err: unknown, value: unknown) => (err ? reject(err) : resolve(value)));
        });
      };
    },
    { custom },
  );
  const tag = (v: unknown) => Object.prototype.toString.call(v).slice(8, -1);
  type ArgSpec = { type: "string" | "boolean"; short?: string; default?: unknown; multiple?: boolean };
  const parseArgs = (config: {
    args?: string[];
    options?: Record<string, ArgSpec>;
    strict?: boolean;
    allowPositionals?: boolean;
  }) => {
    // prettier-ignore
    const { args = process.argv.slice(2), options = {}, strict = true } = config;
    const values: Record<string, unknown> = Object.create(null);
    const positionals: string[] = [];
    const fail = (message: string, code: string) => {
      throw Object.assign(new TypeError(message), { code });
    };
    for (let i = 0; i < args.length; i++) {
      const arg = args[i];
      const m = /^--([^=]+)(?:=(.*))?$/.exec(arg) ?? /^-(\w)()?$/.exec(arg);
      if (!m) {
        if (strict && !config.allowPositionals) fail(`Unexpected argument '${arg}'`, "ERR_PARSE_ARGS_UNEXPECTED_POSITIONAL"); // prettier-ignore
        positionals.push(arg);
        continue;
      }
      const name = arg.startsWith("--") ? m[1] : (Object.keys(options).find((k) => options[k].short === m[1]) ?? m[1]);
      const spec = options[name];
      if (!spec && strict) fail(`Unknown option '${arg}'`, "ERR_PARSE_ARGS_UNKNOWN_OPTION");
      const value = spec?.type === "string" ? m[2] || args[++i] : (m[2] ?? true);
      values[name] = spec?.multiple ? [...((values[name] as unknown[]) ?? []), value] : value;
    }
    for (const [name, spec] of Object.entries(options)) if (!(name in values) && spec.default !== undefined) values[name] = spec.default; // prettier-ignore
    return { values, positionals };
  };
  const util = {
    parseArgs,
    format: (...args: unknown[]) => formatLog(args, inspectOptions),
    inspect: Object.assign((value: unknown, options?: object) => inspect(value, { ...inspectOptions, ...options }), {
      custom: Symbol.for("nodejs.util.inspect.custom"),
    }),
    promisify,
    callbackify:
      (fn: (...a: unknown[]) => Promise<unknown>) =>
      (...args: unknown[]) => {
        const cb = args.pop() as (e: unknown, v?: unknown) => void;
        fn(...args).then(
          (v) => loop.nextTick(() => cb(null, v)),
          (e) => loop.nextTick(() => cb(e)),
        );
      },
    inherits: (ctor: { prototype: object }, parent: { prototype: object }) =>
      void Object.setPrototypeOf(ctor.prototype, parent.prototype),
    deprecate: (fn: (...a: unknown[]) => unknown, message: string) => {
      let warned = false;
      return function (this: unknown, ...args: unknown[]) {
        if (!warned) print("error", `(node) DeprecationWarning: ${message}`);
        warned = true;
        return fn.apply(this, args);
      };
    },
    isDeepStrictEqual: (a: unknown, b: unknown) => {
      try {
        assert.deepEqual(a, b);
        return true;
      } catch {
        return false;
      }
    },
    types: {
      isPromise: (v: unknown) => tag(v) === "Promise",
      isDate: (v: unknown) => tag(v) === "Date",
      isRegExp: (v: unknown) => tag(v) === "RegExp",
      isAsyncFunction: (v: unknown) => tag(v) === "AsyncFunction",
    },
    TextEncoder,
    TextDecoder,
  };

  class StringDecoder {
    private decoder: TextDecoder;
    constructor(encoding = "utf-8") {
      this.decoder = new TextDecoder(encoding);
    }
    write(chunk: Uint8Array) {
      return this.decoder.decode(chunk, { stream: true });
    }
    end(chunk?: Uint8Array) {
      return this.decoder.decode(chunk);
    }
  }

  const os = {
    EOL: "\n",
    platform: () => "linux",
    type: () => "Linux",
    release: () => "6.8.0",
    arch: () => "x64",
    hostname: () => "sandbox",
    homedir: () => "/home/user",
    tmpdir: () => "/tmp",
    cpus: () => Array.from({ length: 4 }, () => ({ model: "Simulated CPU", speed: 3000, times: {} })),
    availableParallelism: () => 4,
    totalmem: () => 8 * 1024 ** 3,
    freemem: () => 4 * 1024 ** 3,
    uptime: () => 3600,
    loadavg: () => [0, 0, 0],
  };

  const events = Object.assign(EventEmitter, { once, on });
  const modules: Record<string, unknown> = {
    assert,
    "assert/strict": assert,
    buffer: { Buffer },
    crypto: createCrypto(loop),
    events,
    express,
    fs,
    "fs/promises": fs.promises,
    http: http.module,
    os,
    path,
    perf_hooks: { performance },
    process,
    stream: streams,
    "stream/promises": streams.promises,
    string_decoder: { StringDecoder },
    timers: { setTimeout, clearTimeout, setInterval, clearInterval, setImmediate: loop.setImmediate },
    "timers/promises": timersPromises,
    url: { URL, URLSearchParams, fileURLToPath: (u: string | URL) => new URL(u).pathname },
    util,
  };

  const require = (name: string) => {
    if (isNodeModule(name)) return modules[name.replace(/^node:/, "")];
    const err = new Error(`Cannot find module '${name}' — the browser sandbox doesn't simulate it`);
    throw Object.assign(err, { code: "MODULE_NOT_FOUND" });
  };

  return {
    globals: {
      require,
      process,
      Buffer,
      setTimeout,
      clearTimeout,
      setInterval,
      clearInterval,
      setImmediate: loop.setImmediate,
      clearImmediate: loop.clearImmediate,
      __dirname: CWD,
      __filename: `${CWD}/index.js`,
      fetch: http.createFetch(realFetch),
    },
    arm: loop.arm,
    dispatch: http.dispatch,
    hasServer: http.hasServer,
    /** Text written with `process.stdout.write` that the next printed line continues. */
    takePartial() {
      const text = partial;
      partial = "";
      return text;
    },
    /** Lets `process.on("uncaughtException" | "unhandledRejection")` handle a failure. */
    handle(kind: string, error: unknown) {
      const event = kind === "unhandled" ? "unhandledRejection" : "uncaughtException";
      if (!process.listenerCount(event)) return false;
      process.emit(event, error, event === "unhandledRejection" ? undefined : event);
      return true;
    },
    /** Called once the program has nothing left to do. */
    exit(code = process.exitCode ?? 0) {
      process.emit("exit", code);
      if (partial) print("log", partial);
      partial = "";
    },
  };
}
