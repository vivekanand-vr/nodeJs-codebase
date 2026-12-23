"use client";
/** React state for one sandbox run at a time: console lines, the error, test results. */
import { useCallback, useEffect, useRef, useState } from "react";
import type { ConsoleEvent, ErrorEvent, HttpEvent, RunEvent, RunRequest, TestEvent } from "./protocol";
import type { RunHandle, RunStatus } from "./supervise";

export type RunPhase = "idle" | "running" | RunStatus;

export interface RunState {
  phase: RunPhase;
  lines: ConsoleEvent[];
  error: ErrorEvent | null;
  tests: TestEvent[];
  responses: HttpEvent[];
  ms: number | null;
}

const EMPTY: RunState = { phase: "idle", lines: [], error: null, tests: [], responses: [], ms: null };

export function useRun() {
  const [state, setState] = useState<RunState>(EMPTY);
  const handle = useRef<RunHandle | null>(null);
  const buffer = useRef<RunEvent[]>([]);
  const frame = useRef<number | null>(null);

  const flush = useCallback(() => {
    frame.current = null;
    const events = buffer.current;
    buffer.current = [];
    if (!events.length) return;
    setState((s) => {
      const next = { ...s, lines: [...s.lines], tests: [...s.tests], responses: [...s.responses] };
      for (const e of events) {
        if (e.type === "console") next.lines.push(e);
        else if (e.type === "error") next.error ??= e;
        else if (e.type === "test") next.tests.push(e);
        else if (e.type === "http") next.responses.push(e);
        else if (e.type === "done") next.ms = e.ms;
      }
      return next;
    });
  }, []);

  const run = useCallback(
    async (request: RunRequest) => {
      handle.current?.cancel();
      buffer.current = [];
      setState({ ...EMPTY, phase: "running" });
      const { runInBrowser } = await import("./runner");
      const h = runInBrowser(request, (e) => {
        buffer.current.push(e);
        frame.current ??= requestAnimationFrame(flush);
      });
      handle.current = h;
      const status = await h.done;
      if (handle.current !== h) return status; // superseded by a newer run
      handle.current = null;
      if (frame.current !== null) cancelAnimationFrame(frame.current);
      flush();
      setState((s) => ({ ...s, phase: status }));
      return status;
    },
    [flush],
  );

  const stop = useCallback(() => handle.current?.cancel(), []);
  const reset = useCallback(() => {
    handle.current?.cancel();
    setState(EMPTY);
  }, []);

  useEffect(() => () => handle.current?.cancel(), []);

  return { state, run, stop, reset };
}
