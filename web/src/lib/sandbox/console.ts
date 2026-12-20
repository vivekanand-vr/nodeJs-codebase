/**
 * A `console` for sandboxed code that prints the way Node's does (format, groups, table,
 * count, time, assert). Each finished line goes to `sink`; nothing touches the real console.
 */
import { formatLog, inspect, type InspectOptions } from "./format.ts";

export type ConsoleLevel = "log" | "info" | "warn" | "error" | "debug";

export interface ConsoleLine {
  level: ConsoleLevel;
  text: string;
}

export interface SandboxConsole {
  log(...args: unknown[]): void;
  info(...args: unknown[]): void;
  debug(...args: unknown[]): void;
  warn(...args: unknown[]): void;
  error(...args: unknown[]): void;
  trace(...args: unknown[]): void;
  dir(value: unknown, options?: { depth?: number | null }): void;
  dirxml(...args: unknown[]): void;
  table(data: unknown, properties?: string[]): void;
  group(...label: unknown[]): void;
  groupCollapsed(...label: unknown[]): void;
  groupEnd(): void;
  count(label?: string): void;
  countReset(label?: string): void;
  time(label?: string): void;
  timeLog(label?: string, ...data: unknown[]): void;
  timeEnd(label?: string): void;
  assert(condition?: unknown, ...data: unknown[]): void;
  clear(): void;
}

export interface ConsoleOptions extends InspectOptions {
  now?: () => number;
}

export function createConsole(sink: (line: ConsoleLine) => void, opts: ConsoleOptions = {}): SandboxConsole {
  const now = opts.now ?? (() => performance.now());
  let indent = "";
  const counts = new Map<string, number>();
  const timers = new Map<string, number>();

  const write = (level: ConsoleLevel, text: string) => {
    sink({ level, text: indent ? indent + text.replaceAll("\n", `\n${indent}`) : text });
  };
  const fmt = (args: unknown[]) => formatLog(args, opts);
  const warnLine = (text: string) => write("warn", text);

  const con: SandboxConsole = {
    log: (...args) => write("log", fmt(args)),
    info: (...args) => write("info", fmt(args)),
    debug: (...args) => write("debug", fmt(args)),
    warn: (...args) => write("warn", fmt(args)),
    error: (...args) => write("error", fmt(args)),
    trace: (...args) => write("error", `Trace${args.length ? `: ${fmt(args)}` : ""}`),
    dir: (value, options) =>
      write("log", inspect(value, { ...opts, ...(options && "depth" in options ? { depth: options.depth } : {}) })),
    dirxml: (...args) => write("log", fmt(args)),
    table: (data, properties) => {
      const table = renderTable(data, properties, opts);
      if (table === null) con.log(data);
      else write("log", table);
    },
    group: (...label) => {
      if (label.length) write("log", fmt(label));
      indent += "  ";
    },
    groupCollapsed: (...label) => con.group(...label),
    groupEnd: () => {
      indent = indent.slice(0, -2);
    },
    count: (label = "default") => {
      const key = `${label}`;
      const n = (counts.get(key) ?? 0) + 1;
      counts.set(key, n);
      write("info", `${key}: ${n}`);
    },
    countReset: (label = "default") => {
      const key = `${label}`;
      if (!counts.has(key)) return warnLine(`Count for '${key}' does not exist`);
      counts.delete(key);
    },
    time: (label = "default") => {
      const key = `${label}`;
      if (timers.has(key)) return warnLine(`Label '${key}' already exists for console.time()`);
      timers.set(key, now());
    },
    timeLog: (label = "default", ...data) => {
      const key = `${label}`;
      const start = timers.get(key);
      if (start === undefined) return warnLine(`No such label '${key}' for console.timeLog()`);
      write("info", `${key}: ${formatTime(now() - start)}${data.length ? ` ${fmt(data)}` : ""}`);
    },
    timeEnd: (label = "default") => {
      const key = `${label}`;
      const start = timers.get(key);
      if (start === undefined) return warnLine(`No such label '${key}' for console.timeEnd()`);
      timers.delete(key);
      write("info", `${key}: ${formatTime(now() - start)}`);
    },
    assert: (condition, ...data) => {
      if (condition) return;
      if (data.length && typeof data[0] === "string") {
        data[0] = `Assertion failed: ${data[0]}`;
        write("warn", fmt(data));
      } else write("warn", fmt(["Assertion failed", ...data]));
    },
    clear: () => {},
  };
  return con;
}

/** Node: "1.234ms", "1.002s", "1:02.345 (m:ss.mmm)" */
export function formatTime(ms: number): string {
  let hours = 0;
  let minutes = 0;
  let seconds = 0;
  if (ms >= 1000) {
    if (ms >= 60_000) {
      if (ms >= 3_600_000) {
        hours = Math.floor(ms / 3_600_000);
        ms -= hours * 3_600_000;
      }
      minutes = Math.floor(ms / 60_000);
      ms -= minutes * 60_000;
    }
    seconds = ms / 1000;
  }
  if (hours !== 0 || minutes !== 0) {
    const [s, msPart] = seconds.toFixed(3).split(".");
    const res = hours !== 0 ? `${hours}:${pad(minutes)}` : minutes;
    return `${res}:${pad(Number(s))}.${msPart} (${hours !== 0 ? "h:m" : ""}m:ss.mmm)`;
  }
  if (seconds !== 0) return `${seconds.toFixed(3)}s`;
  return `${Number(ms.toFixed(3))}ms`;
}
const pad = (n: number) => String(n).padStart(2, "0");

/* ── console.table — port of Node's lib/internal/cli_table.js ───────────────── */

const isPrimitive = (v: unknown) => v === null || (typeof v !== "object" && typeof v !== "function");

function renderTable(data: unknown, properties: string[] | undefined, opts: InspectOptions): string | null {
  if (data === null || typeof data !== "object") return null;
  const inner = (v: unknown) => {
    const depth = v !== null && typeof v === "object" && !Array.isArray(v) && Object.keys(v).length > 2 ? -1 : 0;
    return inspect(v, { ...opts, depth, maxArrayLength: 3, breakLength: Infinity });
  };

  const indexKey = "(index)";
  const valuesKey = "Values";
  const isMap = data instanceof Map;
  const isSet = data instanceof Set;
  let rows: [unknown, unknown][];
  if (isMap) rows = [...(data as Map<unknown, unknown>).entries()];
  else if (isSet) rows = [...(data as Set<unknown>).values()].map((v, i) => [i, v]);
  else rows = Object.keys(data).map((k) => [k, (data as Record<string, unknown>)[k]]);

  if (isMap || isSet) {
    const head = isMap ? ["(iteration index)", "Key", valuesKey] : ["(iteration index)", valuesKey];
    const body = rows.map(([k, v], i) => (isMap ? [String(i), inner(k), inner(v)] : [String(i), inner(v)]));
    return table(head, body);
  }

  const keys: string[] = [];
  const hasPrimitives = rows.some(([, v]) => isPrimitive(v));
  const cells: Map<string, string>[] = [];
  for (const [, v] of rows) {
    const row = new Map<string, string>();
    if (!isPrimitive(v)) {
      const own = properties ?? Object.keys(v as object);
      for (const key of own) {
        if (!keys.includes(key)) keys.push(key);
        if (properties === undefined || Object.prototype.hasOwnProperty.call(v, key)) {
          row.set(key, inner((v as Record<string, unknown>)[key]));
        }
      }
    }
    cells.push(row);
  }
  if (properties) for (const p of properties) if (!keys.includes(p)) keys.push(p);
  const head = [indexKey, ...keys, ...(hasPrimitives ? [valuesKey] : [])];
  const body = rows.map(([k, v], i) => [
    String(k),
    ...keys.map((key) => cells[i].get(key) ?? ""),
    ...(hasPrimitives ? [isPrimitive(v) ? inner(v) : ""] : []),
  ]);
  return table(head, body);
}

function table(head: string[], rows: string[][]): string {
  const widths = head.map((h, i) => Math.max(h.length, ...rows.map((r) => (r[i] ?? "").length)) + 2);
  const line = (l: string, m: string, r: string) => l + widths.map((w) => "─".repeat(w)).join(m) + r;
  const row = (cells: string[]) =>
    "│" + cells.map((c, i) => ` ${c}${" ".repeat(widths[i] - c.length - 1)}`).join("│") + "│";
  return [line("┌", "┬", "┐"), row(head), line("├", "┼", "┤"), ...rows.map(row), line("└", "┴", "┘")].join("\n");
}
