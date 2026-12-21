/// <reference lib="webworker" />
/**
 * Browser host for the sandbox harness. One fresh worker per run (see runner.ts), so the
 * patched Promise and any globals user code touches die with it.
 */
import { execute } from "./harness.ts";
import { installPromiseTracking } from "./promises.ts";
import type { RunEvent, RunRequest } from "./protocol.ts";

declare const self: DedicatedWorkerGlobalScope;

const tracker = installPromiseTracking(self as unknown as typeof globalThis);
const post = (e: RunEvent) => self.postMessage(e);
const beat = setInterval(() => post({ type: "beat" }), 200);

self.addEventListener(
  "message",
  async (event: MessageEvent<RunRequest>) => {
    post({ type: "ready" });
    await execute(event.data, {
      emit: post,
      onUnhandledRejection: (handler) => {
        const listener = (e: PromiseRejectionEvent) => {
          e.preventDefault();
          handler(e.reason);
        };
        self.addEventListener("unhandledrejection", listener);
        return () => self.removeEventListener("unhandledrejection", listener);
      },
      promiseState: (p) => tracker.stateOf(p),
    });
    clearInterval(beat);
  },
  { once: true },
);
