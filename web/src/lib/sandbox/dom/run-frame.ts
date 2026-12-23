/** Main-thread entry for page code: run it in a fresh sandboxed iframe inside `host`. */
import { withBase } from "../../base-path.ts";
import type { RunEvent, RunRequest } from "../protocol.ts";
import { supervise, type RunHandle } from "../supervise.ts";
import { DEFAULT_HTML, frameDocument } from "./document.ts";

const LEVELS = ["log", "info", "debug", "warn", "error"];

/** Page code can post anything to us, so rebuild the events instead of trusting their shape. */
export function readFrameEvent(data: unknown): RunEvent | null {
  if (!data || typeof data !== "object") return null;
  const e = data as Record<string, unknown>;
  switch (e.type) {
    case "ready":
    case "beat":
      return { type: e.type };
    case "console":
      return LEVELS.includes(e.level as string)
        ? ({ type: "console", level: e.level, text: String(e.text) } as RunEvent)
        : null;
    case "error":
      return {
        type: "error",
        kind: e.kind === "syntax" || e.kind === "unhandled" || e.kind === "limit" ? e.kind : "uncaught",
        name: String(e.name),
        message: String(e.message),
        line: typeof e.line === "number" ? e.line : null,
      };
    case "done":
      return { type: "done", status: e.status === "error" ? "error" : "ok", ms: Number(e.ms) || 0 };
    default:
      return null;
  }
}

export function runInFrame(request: RunRequest, onEvent: (e: RunEvent) => void, host: HTMLElement): RunHandle {
  const frame = document.createElement("iframe");
  frame.title = "Preview";
  // no allow-same-origin: page code can't reach the site's storage or DOM
  frame.setAttribute("sandbox", "allow-scripts allow-forms");
  frame.className = "h-full w-full bg-white";
  const script = new URL(withBase("/sandbox/frame.js"), window.location.href).href;
  frame.srcdoc = frameDocument(request.html ?? DEFAULT_HTML, request.css ?? "", script);

  // Browsers ignore element.focus() in a frame that doesn't have the focus itself, so lend it for the run
  const needsFocus = /\.focus\(|\bactiveElement\b/.test(request.code);
  const before = document.activeElement;

  let onMessage: ((e: MessageEvent) => void) | null = null;
  const handle = supervise(
    {
      post: () => {}, // sent once the frame says it is ready
      terminate: () => {
        if (onMessage) window.removeEventListener("message", onMessage);
        frame.remove();
      },
      listen: (emit) => {
        let sent = false;
        onMessage = (e) => {
          if (e.source !== frame.contentWindow) return;
          const event = readFrameEvent(e.data);
          if (!event) return;
          if (event.type === "ready" && !sent) {
            sent = true;
            if (needsFocus) frame.focus({ preventScroll: true });
            frame.contentWindow?.postMessage(request, "*");
          }
          emit(event);
        };
        window.addEventListener("message", onMessage);
      },
    },
    request,
    onEvent,
    { live: true },
  );
  host.replaceChildren(frame);
  if (needsFocus) {
    void handle.done.then(() => {
      if (document.activeElement === frame && before instanceof HTMLElement) before.focus({ preventScroll: true });
    });
  }
  return handle;
}
