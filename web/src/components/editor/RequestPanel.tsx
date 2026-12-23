"use client";
/** Sends HTTP requests to the server the program leaves listening in the simulated Node runtime. */
import { useState, type FormEvent } from "react";
import { Send } from "lucide-react";
import type { HttpEvent, SimRequest } from "@/lib/sandbox/protocol";

/** Does this program start a server we can send requests to? */
export const SERVER_RE = /\bcreateServer\s*\(|\bexpress\s*\(/;

const METHODS = ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"];
const field = "rounded-md border border-border bg-surface-2 px-2 py-1 font-mono text-xs";

export function RequestPanel({
  responses,
  pending,
  onSend,
}: {
  responses: HttpEvent[];
  pending: boolean;
  onSend(request: SimRequest): void;
}) {
  const [method, setMethod] = useState("GET");
  const [path, setPath] = useState("/");
  const [body, setBody] = useState("");
  const hasBody = !["GET", "OPTIONS"].includes(method);

  function submit(e: FormEvent) {
    e.preventDefault();
    const text = hasBody ? body.trim() : "";
    const type = /^[[{]/.test(text) ? "application/json" : "text/plain";
    onSend({ method, path, ...(text ? { body: text, headers: { "content-type": type } } : {}) });
  }

  return (
    <div className="flex flex-col">
      <form onSubmit={submit} className="flex flex-col gap-2 border-b border-border p-3">
        <div className="flex gap-2">
          <select aria-label="Method" value={method} onChange={(e) => setMethod(e.target.value)} className={field}>
            {METHODS.map((m) => (
              <option key={m}>{m}</option>
            ))}
          </select>
          <input
            aria-label="Path"
            value={path}
            onChange={(e) => setPath(e.target.value)}
            spellCheck={false}
            className={`${field} min-w-0 flex-1`}
          />
          <button
            type="submit"
            disabled={pending}
            className="inline-flex items-center gap-1.5 rounded-md bg-accent px-2.5 py-1 text-xs font-medium text-accent-contrast hover:brightness-95 disabled:opacity-50"
          >
            <Send aria-hidden="true" className="size-3" /> Send
          </button>
        </div>
        {hasBody && (
          <textarea
            aria-label="Request body"
            value={body}
            onChange={(e) => setBody(e.target.value)}
            rows={2}
            spellCheck={false}
            placeholder='{"name": "Ada"}'
            className={field}
          />
        )}
        <p className="text-[11px] text-muted">Each send restarts the program and replays your earlier requests.</p>
      </form>
      <ol aria-label="Responses" className="flex flex-col-reverse font-mono text-xs">
        {responses.map(({ request, response, error }, i) => (
          <li key={i} className="border-b border-border px-3 py-2">
            <p>
              <span className="font-semibold">
                {request.method} {request.path}
              </span>
              {response && (
                <span className={`ml-2 ${response.status < 400 ? "text-success" : "text-danger"}`}>
                  {response.status}
                </span>
              )}
            </p>
            {error && <p className="text-danger">{error}</p>}
            {response && (
              <>
                <details className="text-muted">
                  <summary className="cursor-pointer">Headers</summary>
                  {Object.entries(response.headers).map(([name, value]) => (
                    <p key={name} className="break-all">
                      {name}: {String(value)}
                    </p>
                  ))}
                </details>
                <pre className="mt-1 whitespace-pre-wrap break-words">{response.body || "(empty body)"}</pre>
              </>
            )}
          </li>
        ))}
      </ol>
    </div>
  );
}
