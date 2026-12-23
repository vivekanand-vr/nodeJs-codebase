/** Messages between the page and a sandbox worker (browser Worker or Node worker_thread). */
import type { ConsoleLevel } from "./console.ts";
import type { SimRequest, SimResponse } from "./node/http.ts";

export type { SimRequest, SimResponse };

export interface TestSpec {
  name: string;
  /** Runs after the user's code, in the same scope; use `assert.*` / `await`. */
  code: string;
  hidden?: boolean;
}

export interface RunRequest {
  code: string;
  language: "js" | "ts";
  /** Run with the simulated Node runtime (sandbox/node). */
  node?: boolean;
  /** Page code: runs in the preview iframe, which stays alive after the run (sandbox/dom). */
  dom?: boolean;
  html?: string;
  css?: string;
  /** Sent, in order, to the server the program starts (Node runs only). */
  requests?: SimRequest[];
  /** 1-based program lines whose console output is hidden (setup and dependency code). */
  mutedLines?: [number, number][];
  tests?: TestSpec[];
  /** The program's console output must equal these lines (trailing spaces ignored). */
  expectConsole?: string[];
  /** Stop after this many console lines. */
  maxLines?: number;
}

export type ErrorKind = "syntax" | "uncaught" | "unhandled" | "limit";

export type RunEvent =
  | { type: "ready" }
  | { type: "beat" }
  | { type: "console"; level: ConsoleLevel; text: string }
  | { type: "error"; kind: ErrorKind; name: string; message: string; line: number | null }
  | { type: "test"; name: string; pass: boolean; message?: string; hidden: boolean }
  /** `response` is null when nothing answered; `error` says why. */
  | { type: "http"; request: SimRequest; response: SimResponse | null; error?: string }
  | { type: "done"; status: "ok" | "error"; ms: number };

export type ConsoleEvent = Extract<RunEvent, { type: "console" }>;
export type ErrorEvent = Extract<RunEvent, { type: "error" }>;
export type TestEvent = Extract<RunEvent, { type: "test" }>;
export type HttpEvent = Extract<RunEvent, { type: "http" }>;
