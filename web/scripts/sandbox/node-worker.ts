/** worker_threads host for the sandbox harness — the Node twin of src/lib/sandbox/sandbox.worker.ts. */
import { parentPort } from "node:worker_threads";
import { execute } from "../../src/lib/sandbox/harness.ts";
import { installPromiseTracking } from "../../src/lib/sandbox/promises.ts";
import type { RunEvent, RunRequest } from "../../src/lib/sandbox/protocol.ts";

const port = parentPort!;
const tracker = installPromiseTracking();
const post = (e: RunEvent) => port.postMessage(e);
const beat = setInterval(() => post({ type: "beat" }), 200);

port.once("message", async (req: RunRequest) => {
  post({ type: "ready" });
  await execute(req, {
    emit: post,
    onUnhandledRejection: (handler) => {
      const listener = (reason: unknown) => handler(reason);
      process.on("unhandledRejection", listener);
      return () => process.off("unhandledRejection", listener);
    },
    promiseState: (p) => tracker.stateOf(p),
  });
  clearInterval(beat);
});
