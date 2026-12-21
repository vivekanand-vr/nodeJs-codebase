/*
 * ============================================================
 *  CH 04 - fetch, AbortController & Resilient API Clients
 * ============================================================
 *
 *  THEORY:
 *  -------
 *  fetch(url, options) returns a Promise<Response>.
 *
 *  ⚠️ THE #1 fetch GOTCHA: fetch only REJECTS on network failure /
 *  abort. HTTP 404 and 500 RESOLVE normally → you must check res.ok.
 *
 *  RESPONSE API:
 *  ┌────────────────────────┬────────────────────────────────────────────┐
 *  │ res.ok                 │ true for status 200–299                    │
 *  │ res.status / statusText│ 404 / "Not Found"                          │
 *  │ res.headers.get(name)  │ case-insensitive header lookup             │
 *  │ res.json()/text()/blob()│ read the body ONCE (it's a stream)        │
 *  │ res.clone()            │ read the body twice                        │
 *  └────────────────────────┴────────────────────────────────────────────┘
 *
 *  REQUEST OPTIONS: method, headers, body (JSON.stringify / FormData /
 *  URLSearchParams / Blob), signal, credentials ("include" sends cookies
 *  cross-origin), cache, keepalive (send during page unload).
 *
 *  KEY POINTS:
 *  -----------
 *  - Cancel stale requests with AbortController (search-as-you-type,
 *    component unmount, route change) → prevents race conditions where an
 *    OLD response overwrites a NEW one.
 *  - Add timeouts: AbortSignal.timeout(ms); combine with AbortSignal.any.
 *  - Retry only idempotent requests, with backoff (Module_09 CH 04).
 *  - In React apps, libraries like TanStack Query / SWR handle caching,
 *    dedupe, retries and cancellation for you.
 *
 *  This lesson uses a MOCK server (no network needed). Swap `api` for the
 *  real `fetch` and a real URL to try it live.
 * ============================================================
 */

// ─── 1. A MOCK BACKEND (returns real Response objects) ───────

const db = { users: [{ id: 1, name: "Ana" }, { id: 2, name: "Ben" }, { id: 3, name: "Anil" }] };
function mockFetch(url, { method = "GET", body, signal } = {}) {
  return new Promise((resolve, reject) => {
    const { pathname, searchParams } = new URL(url, "https://api.example.com");
    const delay = Number(searchParams.get("delay") ?? 20);
    const timer = setTimeout(() => {
      const json = (data, status = 200) =>
        resolve(new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json" } }));
      if (pathname === "/users" && method === "GET") {
        const q = (searchParams.get("q") ?? "").toLowerCase();
        return json(db.users.filter((u) => u.name.toLowerCase().includes(q)));
      }
      if (pathname === "/users" && method === "POST") {
        const user = { id: db.users.length + 1, ...JSON.parse(body) };
        db.users.push(user);
        return json(user, 201);
      }
      if (pathname === "/flaky") return json({ error: "Service Unavailable" }, 503);
      return json({ error: "Not Found" }, 404);
    }, delay);
    signal?.addEventListener("abort", () => {
      clearTimeout(timer);
      reject(signal.reason ?? new DOMException("Aborted", "AbortError"));
    });
  });
}

async function main() {
  // ─── 2. GET + JSON ─────────────────────────────────────────

  const res = await mockFetch("/users");
  console.log(res.ok, res.status, res.headers.get("content-type")); // Output: true 200 application/json
  console.log((await res.json()).length);                          // Output: 3

  // ─── 3. HTTP ERRORS DON'T REJECT ───────────────────────────

  const notFound = await mockFetch("/nope");
  console.log("resolved with", notFound.status, "ok =", notFound.ok); // Output: resolved with 404 ok = false

  // ─── 4. POST JSON ──────────────────────────────────────────

  const created = await mockFetch("/users", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name: "Cleo" }),
  });
  console.log(created.status, await created.json()); // Output: 201 { id: 4, name: 'Cleo' }

  // ─── 5. A SMALL, ROBUST API CLIENT ─────────────────────────

  class HttpError extends Error {
    constructor(status, body) {
      super(`HTTP ${status}`);
      Object.assign(this, { name: "HttpError", status, body });
    }
  }
  async function api(path, { timeoutMs = 3000, signal, retries = 0, ...init } = {}) {
    for (let attempt = 0; ; attempt++) {
      const combined = AbortSignal.any([AbortSignal.timeout(timeoutMs), ...(signal ? [signal] : [])]);
      try {
        const r = await mockFetch(path, { ...init, signal: combined });
        const data = r.headers.get("content-type")?.includes("json") ? await r.json() : await r.text();
        if (!r.ok) throw new HttpError(r.status, data);
        return data;
      } catch (err) {
        const retryable = err.status >= 500 || err.name === "TimeoutError";
        if (!retryable || attempt >= retries || signal?.aborted) throw err;
        await new Promise((r) => setTimeout(r, 50 * 2 ** attempt)); // backoff
      }
    }
  }

  console.log(await api("/users?q=an")); // Output: [ { id: 1, name: 'Ana' }, { id: 3, name: 'Anil' } ]
  try {
    await api("/flaky", { retries: 2 });
  } catch (e) {
    console.log(e.name, e.status, e.body.error); // Output: HttpError 503 Service Unavailable
  }
  try {
    await api("/users?delay=500", { timeoutMs: 50 });
  } catch (e) {
    console.log("timed out:", e.name); // Output: timed out: TimeoutError
  }

  // ─── 6. CANCEL STALE REQUESTS (search-as-you-type) ─────────

  let controller;
  const rendered = [];
  async function search(q, delay) {
    controller?.abort(); // cancel the previous request
    controller = new AbortController();
    try {
      const results = await api(`/users?q=${q}&delay=${delay}`, { signal: controller.signal });
      rendered.push(`${q} → ${results.map((u) => u.name).join(",")}`);
    } catch (e) {
      if (e.name !== "AbortError") throw e; // aborts are expected, not errors
    }
  }
  // "a" is slow, "an" is fast → without abort, "a"'s results would arrive LAST and overwrite "an"
  await Promise.all([search("a", 200), search("an", 20)]);
  console.log(rendered); // Output: [ 'an → Ana,Anil' ]

  // ─── 7. PARALLEL REQUESTS ──────────────────────────────────

  const [ana, ben] = await Promise.all([api("/users?q=ana"), api("/users?q=ben")]);
  console.log(ana[0].name, ben[0].name); // Output: Ana Ben

  // ─── 8. OTHER BODY TYPES (reference) ───────────────────────

  /*
     // HTML form / file upload — DON'T set Content-Type; the browser adds the boundary
     const fd = new FormData(formElement);
     fd.append("avatar", fileInput.files[0]);
     await fetch("/upload", { method: "POST", body: fd });

     // URL-encoded
     await fetch("/login", { method: "POST", body: new URLSearchParams({ user, pass }) });

     // Download as a file
     const blob = await (await fetch("/report.pdf")).blob();
     const url = URL.createObjectURL(blob);  // <a href={url} download>…; URL.revokeObjectURL(url) later

     // Streaming a large/AI response
     const reader = (await fetch("/stream")).body.pipeThrough(new TextDecoderStream()).getReader();
     for (let r = await reader.read(); !r.done; r = await reader.read()) append(r.value);

     // Send analytics during page unload
     navigator.sendBeacon("/analytics", JSON.stringify(evt));  // or fetch(..., { keepalive: true })
  */

  // ─── 9. REACT: CANCEL ON UNMOUNT (reference) ───────────────

  /*
     useEffect(() => {
       const controller = new AbortController();
       fetch(`/api/users/${id}`, { signal: controller.signal })
         .then((r) => r.json()).then(setUser)
         .catch((e) => { if (e.name !== "AbortError") setError(e); });
       return () => controller.abort();   // runs when id changes or the component unmounts
     }, [id]);
  */
}

main();
