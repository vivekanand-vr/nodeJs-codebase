/*
 * ============================================================
 *  CH 12 - Cookies, Same-Origin Policy & CORS
 * ============================================================
 *
 *  THEORY:
 *  -------
 *  ORIGIN = scheme + host + port.
 *    https://app.example.com:443  vs  https://api.example.com  → DIFFERENT origins
 *  SITE = scheme + registrable domain (eTLD+1).
 *    app.example.com and api.example.com → SAME SITE (example.com)
 *
 *  SAME-ORIGIN POLICY: JS may SEND requests anywhere, but may only READ
 *  responses from its own origin — unless the server opts in with CORS.
 *
 *  COOKIE ATTRIBUTES:
 *  ┌──────────────────┬────────────────────────────────────────────────────┐
 *  │ HttpOnly         │ invisible to document.cookie (XSS can't steal it)  │
 *  │ Secure           │ only sent over HTTPS                               │
 *  │ SameSite=Strict  │ never sent on cross-site requests                  │
 *  │ SameSite=Lax     │ sent on top-level GET navigations only (default)   │
 *  │ SameSite=None    │ sent cross-site (REQUIRES Secure)                  │
 *  │ Domain / Path    │ scope; omit Domain = host-only (safer)             │
 *  │ Max-Age/Expires  │ omitted = session cookie                           │
 *  │ __Host- prefix   │ forces Secure, Path=/, no Domain                   │
 *  │ Partitioned      │ CHIPS: 3rd-party cookie keyed per top-level site   │
 *  └──────────────────┴────────────────────────────────────────────────────┘
 *
 *  CORS FLOW:
 *   Simple request (GET/POST with simple headers) → browser sends it and
 *   checks Access-Control-Allow-Origin on the response.
 *   Anything else (PUT/DELETE, JSON content-type, Authorization header) →
 *   PREFLIGHT: OPTIONS request first, asking permission.
 *
 *  KEY POINTS:
 *  -----------
 *  - CORS is enforced by the BROWSER. curl/Postman/servers ignore it.
 *  - CORS is NOT a security layer for your API — it protects USERS' data
 *    from being read by other sites. Still authenticate every request.
 *  - credentials: "include" requires Allow-Credentials: true AND a
 *    specific origin (never "*").
 *  - Dev tip: avoid CORS entirely with a dev-server proxy (Vite/Next rewrites).
 * ============================================================
 */

// ─── 1. ORIGIN vs SITE ───────────────────────────────────────

const sameOrigin = (a, b) => new URL(a).origin === new URL(b).origin;
const registrable = (host) => host.split(".").slice(-2).join("."); // simplified (real: Public Suffix List)
const sameSite = (a, b) => new URL(a).protocol === new URL(b).protocol && registrable(new URL(a).hostname) === registrable(new URL(b).hostname);

const pairs = [
  ["https://app.example.com", "https://app.example.com/page"],
  ["https://app.example.com", "https://api.example.com"],
  ["https://app.example.com", "http://app.example.com"],
  ["https://app.example.com", "https://app.example.com:8443"],
  ["https://app.example.com", "https://evil.com"],
];
for (const [a, b] of pairs) console.log(`${b.padEnd(32)} same-origin=${sameOrigin(a, b)} same-site=${sameSite(a, b)}`);
// Output:
// https://app.example.com/page     same-origin=true same-site=true
// https://api.example.com          same-origin=false same-site=true
// http://app.example.com           same-origin=false same-site=false
// https://app.example.com:8443     same-origin=false same-site=true
// https://evil.com                 same-origin=false same-site=false

// ─── 2. PARSING & BUILDING Set-Cookie HEADERS ────────────────

function serializeCookie(name, value, opts = {}) {
  const parts = [`${name}=${encodeURIComponent(value)}`];
  if (opts.maxAge != null) parts.push(`Max-Age=${opts.maxAge}`);
  if (opts.domain) parts.push(`Domain=${opts.domain}`);
  parts.push(`Path=${opts.path ?? "/"}`);
  if (opts.httpOnly) parts.push("HttpOnly");
  if (opts.secure) parts.push("Secure");
  if (opts.sameSite) parts.push(`SameSite=${opts.sameSite}`);
  if (opts.sameSite === "None" && !opts.secure) throw new Error("SameSite=None requires Secure");
  return parts.join("; ");
}
console.log(serializeCookie("__Host-sid", "abc 123", { httpOnly: true, secure: true, sameSite: "Lax", maxAge: 3600 }));
// Output: __Host-sid=abc%20123; Max-Age=3600; Path=/; HttpOnly; Secure; SameSite=Lax
try {
  serializeCookie("tracker", "1", { sameSite: "None" });
} catch (e) {
  console.log(e.message); // Output: SameSite=None requires Secure
}

// ─── 3. WILL THE BROWSER SEND THIS COOKIE? ───────────────────

function willSend(cookie, { pageUrl, requestUrl, isTopLevelNavigation, method = "GET" }) {
  const crossSite = !sameSite(pageUrl, requestUrl);
  if (cookie.secure && new URL(requestUrl).protocol !== "https:") return false;
  if (!crossSite) return true;
  if (cookie.sameSite === "Strict") return false;
  if (cookie.sameSite === "Lax") return Boolean(isTopLevelNavigation) && method === "GET";
  return cookie.sameSite === "None" && cookie.secure;
}
const session = { sameSite: "Lax", secure: true };
console.log(
  willSend(session, { pageUrl: "https://evil.com", requestUrl: "https://bank.com/transfer", method: "POST" }), // CSRF form post
  willSend(session, { pageUrl: "https://google.com", requestUrl: "https://bank.com/", isTopLevelNavigation: true }) // clicking a link
); // Output: false true

// ─── 4. CORS: WHICH REQUESTS NEED A PREFLIGHT? ───────────────

const SIMPLE_METHODS = ["GET", "HEAD", "POST"];
const SIMPLE_CONTENT_TYPES = ["application/x-www-form-urlencoded", "multipart/form-data", "text/plain"];
const SAFE_HEADERS = ["accept", "accept-language", "content-language", "content-type"];
function needsPreflight({ method = "GET", headers = {} }) {
  if (!SIMPLE_METHODS.includes(method.toUpperCase())) return true;
  for (const [k, v] of Object.entries(headers)) {
    if (!SAFE_HEADERS.includes(k.toLowerCase())) return true;
    if (k.toLowerCase() === "content-type" && !SIMPLE_CONTENT_TYPES.includes(v.split(";")[0])) return true;
  }
  return false;
}
console.log(needsPreflight({ method: "GET" }));                                                   // Output: false
console.log(needsPreflight({ method: "POST", headers: { "Content-Type": "application/json" } })); // Output: true
console.log(needsPreflight({ method: "GET", headers: { Authorization: "Bearer x" } }));          // Output: true
console.log(needsPreflight({ method: "DELETE" }));                                                // Output: true

// ─── 5. CORS SERVER LOGIC (what Express `cors()` does) ───────

const ALLOWED_ORIGINS = new Set(["https://app.example.com", "http://localhost:5173"]);
function corsHeaders(req) {
  const origin = req.headers.origin;
  if (!origin || !ALLOWED_ORIGINS.has(origin)) return {}; // no headers → browser blocks the READ
  const h = {
    "Access-Control-Allow-Origin": origin, // echo a specific origin (needed with credentials)
    "Access-Control-Allow-Credentials": "true",
    Vary: "Origin", // caches must key on Origin!
  };
  if (req.method === "OPTIONS") {
    h["Access-Control-Allow-Methods"] = "GET,POST,PUT,DELETE";
    h["Access-Control-Allow-Headers"] = req.headers["access-control-request-headers"] ?? "";
    h["Access-Control-Max-Age"] = "600"; // cache the preflight for 10 min
  }
  return h;
}
console.log(corsHeaders({ method: "OPTIONS", headers: { origin: "https://app.example.com", "access-control-request-headers": "content-type,authorization" } }));
// Output: { 'Access-Control-Allow-Origin': 'https://app.example.com', 'Access-Control-Allow-Credentials': 'true', Vary: 'Origin', 'Access-Control-Allow-Methods': 'GET,POST,PUT,DELETE', 'Access-Control-Allow-Headers': 'content-type,authorization', 'Access-Control-Max-Age': '600' }
console.log(corsHeaders({ method: "GET", headers: { origin: "https://evil.com" } })); // Output: {}

// ─── 6. CLIENT SIDE (reference) ──────────────────────────────

/*
   // Send cookies to a different origin (API on api.example.com)
   fetch("https://api.example.com/me", { credentials: "include" });

   // Typical CORS error in the console:
   // "No 'Access-Control-Allow-Origin' header is present on the requested resource."
   // → fix it on the SERVER (or proxy in dev). `mode: "no-cors"` does NOT fix it:
   //   it returns an opaque response you can't read.

   // Next.js dev proxy (next.config.js):
   // async rewrites() { return [{ source: "/api/:path*", destination: "http://localhost:4000/:path*" }]; }
*/
