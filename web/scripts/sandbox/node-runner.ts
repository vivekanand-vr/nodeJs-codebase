/** Run sandbox requests in Node worker_threads — used by tests and scripts/verify-snippets.ts. */
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { Worker } from "node:worker_threads";
import type { RunEvent, RunRequest } from "../../src/lib/sandbox/protocol.ts";
import { supervise, type RunStatus, type SuperviseOptions } from "../../src/lib/sandbox/supervise.ts";

export interface NodeRunResult {
  status: RunStatus;
  events: RunEvent[];
}

// Under Vitest's jsdom environment import.meta.url isn't a file: URL, so fall back to the cwd (web/).
const WORKER_PATH = import.meta.url.startsWith("file:")
  ? fileURLToPath(new URL("./node-worker.ts", import.meta.url))
  : join(process.cwd(), "scripts", "sandbox", "node-worker.ts");

export function runInNode(request: RunRequest, options?: SuperviseOptions): Promise<NodeRunResult> {
  const worker = new Worker(WORKER_PATH);
  const events: RunEvent[] = [];
  const handle = supervise(
    {
      post: (m) => worker.postMessage(m),
      terminate: () => void worker.terminate(),
      listen: (onMessage, onCrash) => {
        worker.on("message", onMessage);
        worker.on("error", (err) => onCrash(err.message));
      },
    },
    request,
    (e) => events.push(e),
    options,
  );
  return handle.done.then((status) => ({ status, events }));
}
