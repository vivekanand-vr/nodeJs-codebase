/**
 * Drives one run in a disposable worker (browser Worker or Node worker_thread) and kills it when
 * it stops answering (a busy loop blocks the heartbeat) or runs too long overall.
 */
import type { RunEvent, RunRequest } from "./protocol.ts";

export interface WorkerHandle {
  post(message: RunRequest): void;
  terminate(): void;
  /** Subscribe to messages and crashes. */
  listen(onMessage: (event: RunEvent) => void, onCrash: (message: string) => void): void;
}

export interface SuperviseOptions {
  /** Kill if the worker sends no heartbeat for this long (infinite loop). */
  stallMs?: number;
  /** Kill after this long in total (timers that never stop). */
  wallMs?: number;
  /** Time allowed to boot the worker and load the transpiler. */
  bootMs?: number;
  /** Keep forwarding events after the run ends, until `cancel()` (interactive pages). */
  live?: boolean;
}

export type RunStatus = "ok" | "error" | "timeout" | "cancelled";

export interface RunHandle {
  done: Promise<RunStatus>;
  cancel(): void;
}

// Node runs get a longer stall limit: their synchronous password hashing is much slower here.
export function supervise(
  worker: WorkerHandle,
  request: RunRequest,
  onEvent: (event: RunEvent) => void,
  { stallMs = request.node ? 8000 : 2000, wallMs = 15000, bootMs = 15000, live = false }: SuperviseOptions = {},
): RunHandle {
  let finish!: (s: RunStatus) => void;
  const done = new Promise<RunStatus>((r) => (finish = r));
  let finished = false;
  let started = false;
  let lastBeat = Date.now();
  const startedAt = Date.now();

  const end = (status: RunStatus) => {
    if (finished) return;
    finished = true;
    clearInterval(watch);
    if (!live || status === "timeout" || status === "cancelled") worker.terminate();
    finish(status);
  };
  const kill = (message: string) => {
    if (finished) return;
    onEvent({ type: "error", kind: "limit", name: "TimeoutError", message, line: null });
    onEvent({ type: "done", status: "error", ms: Date.now() - startedAt });
    end("timeout");
  };

  const watch = setInterval(() => {
    const now = Date.now();
    if (!started) {
      if (now - startedAt > bootMs) kill("The sandbox didn't start in time");
      return;
    }
    if (now - lastBeat > stallMs) {
      kill(`Stopped: the code ran for over ${stallMs / 1000}s without pausing — is there an infinite loop?`);
    } else if (now - startedAt > wallMs) {
      kill(`Stopped after ${wallMs / 1000}s — something (a timer or interval?) kept the program running`);
    }
  }, 100);

  worker.listen(
    (event) => {
      if (finished) {
        if (live && (event.type === "console" || event.type === "error")) onEvent(event);
        return;
      }
      if (event.type === "ready" || event.type === "beat") {
        started = true;
        lastBeat = Date.now();
        return;
      }
      lastBeat = Date.now();
      onEvent(event);
      if (event.type === "done") end(event.status);
    },
    (message) => {
      if (finished) return;
      onEvent({ type: "error", kind: "uncaught", name: "Error", message: `Sandbox crashed: ${message}`, line: null });
      onEvent({ type: "done", status: "error", ms: Date.now() - startedAt });
      end("error");
    },
  );
  worker.post(request);

  return {
    done,
    cancel: () => {
      if (finished) return live ? worker.terminate() : undefined;
      onEvent({ type: "error", kind: "limit", name: "Stopped", message: "Stopped by you", line: null });
      onEvent({ type: "done", status: "error", ms: Date.now() - startedAt });
      end("cancelled");
    },
  };
}
