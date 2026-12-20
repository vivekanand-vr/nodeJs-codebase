/** Main-thread entry: run code in a fresh, disposable Web Worker. */
import type { RunEvent, RunRequest } from "./protocol.ts";
import { supervise, type RunHandle, type SuperviseOptions } from "./supervise.ts";

export function runInBrowser(
  request: RunRequest,
  onEvent: (e: RunEvent) => void,
  options?: SuperviseOptions,
): RunHandle {
  const worker = new Worker(new URL("./sandbox.worker.ts", import.meta.url), { type: "module", name: "sandbox" });
  return supervise(
    {
      post: (m) => worker.postMessage(m),
      terminate: () => worker.terminate(),
      listen: (onMessage, onCrash) => {
        worker.addEventListener("message", (e: MessageEvent<RunEvent>) => onMessage(e.data));
        worker.addEventListener("error", (e) => {
          e.preventDefault();
          onCrash(e.message || "the worker failed to load");
        });
      },
    },
    request,
    onEvent,
    options,
  );
}
