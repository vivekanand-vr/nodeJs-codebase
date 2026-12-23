/**
 * Runs inside the preview iframe (bundled to public/sandbox/frame.js by scripts/build-frame.mjs).
 * The iframe page of sandbox.worker.ts: same harness, but the page stays alive after the run so
 * its buttons keep working.
 */
import { execute } from "../harness.ts";
import { installPromiseTracking } from "../promises.ts";
import type { RunEvent, RunRequest } from "../protocol.ts";
import { createGuard, GUARD, guardLoops, LoopTimeout } from "./loop-guard.ts";
import { installStorage } from "./storage.ts";

const post = (e: RunEvent) => window.parent.postMessage(e, "*");
const tracker = installPromiseTracking(window as unknown as typeof globalThis);
installStorage(window);

// Dialogs are blocked in the sandbox; show what they would have said instead.
const say = (kind: string, message: unknown) =>
  post({ type: "console", level: "info", text: `[${kind}] ${message === undefined ? "" : String(message)}` });
window.alert = (message?: unknown) => say("alert", message);
window.confirm = (message?: string) => (say("confirm", message), true);
window.prompt = (message?: string, value = "") => (say("prompt", message), value);

Object.defineProperty(window, GUARD, { value: createGuard() });
setInterval(() => post({ type: "beat" }), 200);

window.addEventListener("message", function start(event: MessageEvent<RunRequest>) {
  if (event.source !== window.parent) return;
  window.removeEventListener("message", start);
  event.stopImmediatePropagation();
  void execute(event.data, {
    emit: post,
    instrument: guardLoops,
    isLimit: (error) => error instanceof LoopTimeout,
    onError(handler) {
      window.addEventListener("error", (e) => {
        e.preventDefault();
        handler(e.error ?? new Error(e.message));
      });
    },
    onUnhandledRejection(handler) {
      const listener = (e: PromiseRejectionEvent) => {
        e.preventDefault();
        handler(e.reason);
      };
      window.addEventListener("unhandledrejection", listener);
      return () => window.removeEventListener("unhandledrejection", listener);
    },
    promiseState: (p) => tracker.stateOf(p),
  });
});
post({ type: "ready" });
