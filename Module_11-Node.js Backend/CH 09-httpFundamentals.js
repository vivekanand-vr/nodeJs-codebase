/*
 * ============================================================
 *  CH 09 - HTTP Fundamentals & REST API Design
 * ============================================================
 *
 *  THEORY:
 *  -------
 *  HTTP is a stateless request/response protocol.
 *
 *    REQUEST                              RESPONSE
 *    POST /api/v1/users HTTP/1.1          HTTP/1.1 201 Created
 *    Host: api.example.com                Content-Type: application/json
 *    Content-Type: application/json       Location: /api/v1/users/42
 *    Authorization: Bearer eyJ...
 *                                         {"id":42,"name":"Ana"}
 *    {"name":"Ana"}
 *
 *  METHODS:
 *  ┌────────┬────────────────────────────┬──────┬────────────┬──────────┐
 *  │ Method │ Purpose                    │ Safe │ Idempotent │ Body     │
 *  ├────────┼────────────────────────────┼──────┼────────────┼──────────┤
 *  │ GET    │ read                       │  ✓   │     ✓      │ no       │
 *  │ POST   │ create / action            │  ✗   │     ✗      │ yes      │
 *  │ PUT    │ replace whole resource     │  ✗   │     ✓      │ yes      │
 *  │ PATCH  │ partial update             │  ✗   │   ✗ (*)    │ yes      │
 *  │ DELETE │ remove                     │  ✗   │     ✓      │ optional │
 *  │ HEAD   │ GET without body           │  ✓   │     ✓      │ no       │
 *  │ OPTIONS│ capabilities / CORS preflight │ ✓ │     ✓      │ no       │
 *  └────────┴────────────────────────────┴──────┴────────────┴──────────┘
 *
 *  STATUS CODES:
 *   2xx success  200 OK · 201 Created · 202 Accepted · 204 No Content
 *   3xx redirect 301 Moved · 302 Found · 304 Not Modified · 307/308
 *   4xx client   400 Bad Request · 401 Unauthenticated · 403 Forbidden ·
 *                404 Not Found · 405 Method Not Allowed · 409 Conflict ·
 *                413 Too Large · 415 Unsupported Media · 422 Unprocessable ·
 *                429 Too Many Requests
 *   5xx server   500 Internal · 502 Bad Gateway · 503 Unavailable · 504 Timeout
 *
 *  REST DESIGN RULES OF THUMB:
 *   - Nouns, plural:  /users, /users/42, /users/42/orders
 *   - Version:        /api/v1/...
 *   - Filter/sort/paginate via query: ?status=paid&sort=-createdAt&limit=20&cursor=abc
 *   - Consistent error shape: { error: { code, message, details } }
 *
 *  KEY POINTS:
 *  -----------
 *  - 401 = "who are you?" (not logged in); 403 = "I know you, but no".
 *  - Always set Content-Type; limit body size; handle bad JSON → 400.
 *  - CORS is enforced by BROWSERS; servers just send the headers.
 * ============================================================
 */

const http = require("node:http");
const crypto = require("node:crypto");

// ─── 1. A RAW node:http REST API ─────────────────────────────

const products = new Map([
  [1, { id: 1, name: "Keyboard", price: 2499 }],
  [2, { id: 2, name: "Mouse", price: 999 }],
]);
let nextId = 3;
const ALLOWED_ORIGINS = new Set(["https://app.example.com"]);

function send(res, status, body, headers = {}) {
  const payload = body === undefined ? "" : JSON.stringify(body);
  res.writeHead(status, {
    ...(payload && { "Content-Type": "application/json; charset=utf-8" }),
    ...headers,
  });
  res.end(payload);
}

async function readJson(req, limitBytes = 1_000_000) {
  if (!req.headers["content-type"]?.startsWith("application/json")) {
    throw Object.assign(new Error("Content-Type must be application/json"), { status: 415 });
  }
  let size = 0;
  const chunks = [];
  for await (const chunk of req) {
    size += chunk.length;
    if (size > limitBytes) throw Object.assign(new Error("Payload too large"), { status: 413 });
    chunks.push(chunk);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch {
    throw Object.assign(new Error("Malformed JSON"), { status: 400 });
  }
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);
  const origin = req.headers.origin;

  // CORS
  if (origin && ALLOWED_ORIGINS.has(origin)) {
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Vary", "Origin");
  }
  if (req.method === "OPTIONS") {
    return send(res, 204, undefined, {
      "Access-Control-Allow-Methods": "GET,POST,PUT,DELETE",
      "Access-Control-Allow-Headers": "Content-Type,Authorization",
      "Access-Control-Max-Age": "600",
    });
  }

  if (url.pathname === "/hang") return; // simulates a stuck upstream: never responds

  try {
    const match = url.pathname.match(/^\/api\/v1\/products(?:\/(\d+))?$/);
    if (!match) return send(res, 404, { error: { code: "NOT_FOUND", message: "Route not found" } });
    const id = match[1] && Number(match[1]);

    if (req.method === "GET" && !id) {
      const maxPrice = Number(url.searchParams.get("maxPrice") ?? Infinity);
      const list = [...products.values()].filter((p) => p.price <= maxPrice);
      return send(res, 200, { data: list, count: list.length });
    }
    if (req.method === "GET" && id) {
      const product = products.get(id);
      if (!product) return send(res, 404, { error: { code: "NOT_FOUND", message: `Product ${id} not found` } });
      // Conditional GET with ETag → 304 saves bandwidth
      const etag = `"${crypto.createHash("sha1").update(JSON.stringify(product)).digest("hex")}"`;
      if (req.headers["if-none-match"] === etag) return send(res, 304);
      return send(res, 200, product, { ETag: etag, "Cache-Control": "private, max-age=0, must-revalidate" });
    }
    if (req.method === "POST" && !id) {
      const body = await readJson(req);
      if (typeof body.name !== "string" || typeof body.price !== "number") {
        return send(res, 422, { error: { code: "VALIDATION", message: "name (string) and price (number) required" } });
      }
      const created = { id: nextId++, name: body.name, price: body.price };
      products.set(created.id, created);
      return send(res, 201, created, { Location: `/api/v1/products/${created.id}` });
    }
    if (req.method === "DELETE" && id) {
      products.delete(id); // idempotent: deleting twice is still "gone"
      return send(res, 204);
    }
    return send(res, 405, { error: { code: "METHOD_NOT_ALLOWED", message: `${req.method} not allowed` } }, { Allow: "GET,POST,DELETE" });
  } catch (err) {
    return send(res, err.status ?? 500, { error: { code: "ERROR", message: err.status ? err.message : "Internal Server Error" } });
  }
});

// ─── 2. CLIENT REQUESTS WITH fetch ───────────────────────────

async function main() {
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  const base = `http://127.0.0.1:${server.address().port}/api/v1/products`;
  const show = async (label, res) => {
    const text = await res.text();
    console.log(`${label} → ${res.status}`, text ? text : "(no body)");
    return res;
  };

  await show("GET list", await fetch(`${base}?maxPrice=1000`));
  // Output: GET list → 200 {"data":[{"id":2,"name":"Mouse","price":999}],"count":1}

  const created = await fetch(base, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name: "Monitor", price: 15999 }),
  });
  console.log("Location header:", created.headers.get("location")); // Output: Location header: /api/v1/products/3
  await show("POST", created);
  // Output: POST → 201 {"id":3,"name":"Monitor","price":15999}

  await show("POST bad JSON", await fetch(base, { method: "POST", headers: { "Content-Type": "application/json" }, body: "{oops" }));
  // Output: POST bad JSON → 400 {"error":{"code":"ERROR","message":"Malformed JSON"}}
  await show("POST wrong type", await fetch(base, { method: "POST", headers: { "Content-Type": "text/plain" }, body: "hi" }));
  // Output: POST wrong type → 415 {"error":{"code":"ERROR","message":"Content-Type must be application/json"}}
  await show("POST invalid", await fetch(base, { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" }));
  // Output: POST invalid → 422 {...VALIDATION...}

  // ETag / 304 Not Modified
  const first = await fetch(`${base}/1`);
  const etag = first.headers.get("etag");
  await first.text();
  await show("GET with If-None-Match", await fetch(`${base}/1`, { headers: { "If-None-Match": etag } }));
  // Output: GET with If-None-Match → 304 (no body)

  await show("PUT (not allowed)", await fetch(`${base}/1`, { method: "PUT" }));
  // Output: PUT (not allowed) → 405 {...}
  await show("DELETE", await fetch(`${base}/2`, { method: "DELETE" }));
  // Output: DELETE → 204 (no body)
  await show("GET deleted", await fetch(`${base}/2`));
  // Output: GET deleted → 404 {"error":{"code":"NOT_FOUND","message":"Product 2 not found"}}

  // CORS preflight (what a browser sends before a cross-origin JSON POST)
  const preflight = await fetch(base, {
    method: "OPTIONS",
    headers: { Origin: "https://app.example.com", "Access-Control-Request-Method": "POST" },
  });
  console.log("CORS allow-origin:", preflight.headers.get("access-control-allow-origin"), preflight.status);
  // Output: CORS allow-origin: https://app.example.com 204

  // Timeouts on the client side — never wait forever
  try {
    await fetch(`http://127.0.0.1:${server.address().port}/hang`, { signal: AbortSignal.timeout(50) });
  } catch (e) {
    console.log("client timeout:", e.name); // Output: client timeout: TimeoutError
  }

  server.closeAllConnections(); // drop the hung socket
  server.close();
}

main();
