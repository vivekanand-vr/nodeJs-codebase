/*
 * ============================================================
 *  CH 11 - Frontend Security: XSS, CSRF, Clickjacking & CSP
 * ============================================================
 *
 *  THEORY:
 *  -------
 *  ┌──────────────┬───────────────────────────────────┬──────────────────────────────────┐
 *  │ Attack       │ What happens                      │ Main defences                    │
 *  ├──────────────┼───────────────────────────────────┼──────────────────────────────────┤
 *  │ XSS          │ attacker's JS runs on YOUR origin │ escape output, textContent,      │
 *  │ (Cross-Site  │ → steals tokens, acts as the user │ sanitise HTML (DOMPurify), CSP,  │
 *  │  Scripting)  │                                   │ Trusted Types, HttpOnly cookies  │
 *  │ CSRF         │ another site makes the user's     │ SameSite cookies, CSRF tokens,   │
 *  │              │ browser send an authenticated req │ check Origin header, no GET      │
 *  │              │                                   │ side effects                     │
 *  │ Clickjacking │ your page in an invisible iframe; │ frame-ancestors 'none' (CSP),    │
 *  │              │ the user clicks hidden buttons    │ X-Frame-Options: DENY            │
 *  │ Open redirect│ ?next=https://evil.com            │ allow-list redirect targets      │
 *  │ Tabnabbing   │ window.opener.location = phishing │ rel="noopener" (default now)     │
 *  └──────────────┴───────────────────────────────────┴──────────────────────────────────┘
 *
 *  XSS TYPES: Stored (saved in DB), Reflected (in the URL), DOM-based
 *  (client JS writes untrusted data into a dangerous sink).
 *
 *  DANGEROUS SINKS: innerHTML, outerHTML, insertAdjacentHTML,
 *  document.write, eval, new Function, setTimeout("string"),
 *  href/src = "javascript:...", React's dangerouslySetInnerHTML.
 *
 *  KEY POINTS:
 *  -----------
 *  - Frameworks (React/Vue) escape text by default — the holes are the
 *    escape hatches (dangerouslySetInnerHTML, v-html, href={userUrl}).
 *  - Never put tokens in localStorage if you can use HttpOnly cookies.
 *  - CSP is defence-in-depth: it limits damage when escaping fails.
 * ============================================================
 */

const app = document.getElementById("app");
const payload = `<img src=x onerror="window.__pwned = true">Nice post!`;

// ─── 1. DOM XSS: innerHTML vs textContent ────────────────────

const unsafe = document.createElement("div");
unsafe.innerHTML = payload; // ❌ the <img> element is created → onerror can run in a browser
console.log("innerHTML created an <img>:", unsafe.querySelector("img") !== null); // Output: innerHTML created an <img>: true

const safe = document.createElement("div");
safe.textContent = payload; // ✅ rendered as literal text
console.log("textContent created an <img>:", safe.querySelector("img") !== null); // Output: textContent created an <img>: false

// ─── 2. ESCAPING FOR HTML TEMPLATES ──────────────────────────

const escapeHtml = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

// Tagged template: escapes every interpolated value automatically
const html = (strings, ...values) => strings.reduce((out, str, i) => out + str + (i < values.length ? escapeHtml(values[i]) : ""), "");

const comment = { author: `<script>alert(1)</script>`, text: payload };
const markup = html`<li><b>${comment.author}</b>: ${comment.text}</li>`;
console.log(markup);
// Output: <li><b>&lt;script&gt;alert(1)&lt;/script&gt;</b>: &lt;img src=x onerror=&quot;window.__pwned = true&quot;&gt;Nice post!</li>

// ─── 3. SANITISING WHEN YOU MUST ALLOW SOME HTML ─────────────

// Allow-list sanitiser (educational — in production use DOMPurify)
function sanitize(dirty, allowed = { B: [], I: [], EM: [], STRONG: [], A: ["href"], P: [], BR: [] }) {
  const doc = new DOMParser().parseFromString(dirty, "text/html"); // inert document: scripts don't run
  const walk = (node) => {
    for (const child of [...node.children]) {
      if (!(child.tagName in allowed)) {
        child.replaceWith(...child.childNodes); // unwrap unknown tags, keep text
        continue; // (re-walk is skipped for brevity)
      }
      for (const attr of [...child.attributes]) {
        const ok = allowed[child.tagName].includes(attr.name);
        const jsUrl = attr.name === "href" && !/^(https?:|mailto:|\/)/i.test(attr.value.trim());
        if (!ok || jsUrl) child.removeAttribute(attr.name);
      }
      walk(child);
    }
  };
  walk(doc.body);
  return doc.body.innerHTML;
}
console.log(sanitize(`<p onclick="steal()">Hi <b>there</b> <a href="javascript:steal()">x</a> <a href="https://ok.dev">ok</a><img src=x onerror=alert(1)></p>`));
// Output: <p>Hi <b>there</b> <a>x</a> <a href="https://ok.dev">ok</a></p>

// ─── 4. URL INJECTION (href = user input) ────────────────────

function safeUrl(input) {
  try {
    const url = new URL(input, document.baseURI);
    return ["http:", "https:", "mailto:"].includes(url.protocol) ? url.href : "about:blank";
  } catch {
    return "about:blank";
  }
}
console.log(safeUrl("javascript:alert(document.cookie)")); // Output: about:blank
console.log(safeUrl("https://example.com/profile"));       // Output: https://example.com/profile
// React: <a href={userUrl}> with "javascript:" is only warned about in dev — validate it yourself!

// Open-redirect guard: only allow same-origin relative paths
const safeRedirect = (next) => (next?.startsWith("/") && !next.startsWith("//") ? next : "/");
console.log(safeRedirect("//evil.com"), safeRedirect("/dashboard")); // Output: / /dashboard

// ─── 5. CSRF — HOW IT WORKS & HOW TO STOP IT ─────────────────

/*
   evil.com contains:
     <form action="https://bank.com/transfer" method="POST">
       <input name="to" value="attacker"><input name="amount" value="1000">
     </form><script>document.forms[0].submit()</script>
   The browser attaches bank.com's cookies → the bank thinks it's the user.

   DEFENCES:
   1) Session cookie with SameSite=Lax (default in modern browsers) or Strict
   2) Synchroniser token: server puts a random token in the page/meta tag;
      every mutating request must send it back in a header
   3) Server checks the Origin / Sec-Fetch-Site header
   4) Never change state on GET
*/
const csrfToken = crypto.randomUUID(); // normally rendered by the server: <meta name="csrf-token" content="...">
function secureFetchInit(init = {}) {
  const method = (init.method ?? "GET").toUpperCase();
  if (["GET", "HEAD", "OPTIONS"].includes(method)) return init;
  return { ...init, credentials: "same-origin", headers: { ...init.headers, "X-CSRF-Token": csrfToken } };
}
console.log(Object.keys(secureFetchInit({ method: "POST" }).headers)); // Output: [ 'X-CSRF-Token' ]

// ─── 6. CONTENT SECURITY POLICY ──────────────────────────────

/*
   Response header (set by the server / Next.js middleware):

   Content-Security-Policy:
     default-src 'self';
     script-src 'self' 'nonce-r4nd0m' 'strict-dynamic';   ← only scripts with this nonce
     style-src 'self' 'unsafe-inline';
     img-src 'self' data: https://cdn.example.com;
     connect-src 'self' https://api.example.com;
     frame-ancestors 'none';                              ← anti-clickjacking
     object-src 'none'; base-uri 'none';
     upgrade-insecure-requests;
     report-to csp-endpoint;

   Roll out with Content-Security-Policy-Report-Only first.
*/
function buildCsp(nonce, { apiOrigin }) {
  const directives = {
    "default-src": ["'self'"],
    "script-src": ["'self'", `'nonce-${nonce}'`, "'strict-dynamic'"],
    "connect-src": ["'self'", apiOrigin],
    "frame-ancestors": ["'none'"],
    "object-src": ["'none'"],
    "base-uri": ["'none'"],
  };
  return Object.entries(directives).map(([k, v]) => `${k} ${v.join(" ")}`).join("; ");
}
console.log(buildCsp("abc123", { apiOrigin: "https://api.example.com" }));
// Output: default-src 'self'; script-src 'self' 'nonce-abc123' 'strict-dynamic'; connect-src 'self' https://api.example.com; frame-ancestors 'none'; object-src 'none'; base-uri 'none'

// ─── 7. TRUSTED TYPES (Chromium) — LOCK DOWN SINKS ───────────

if (window.trustedTypes?.createPolicy) {
  // With CSP `require-trusted-types-for 'script'`, innerHTML only accepts TrustedHTML
  const policy = trustedTypes.createPolicy("app-sanitizer", { createHTML: (s) => sanitize(s) });
  app.innerHTML = policy.createHTML("<b>safe</b><script>bad()</script>");
} else {
  console.log("Trusted Types not supported here (Chromium-only feature)");
}

// ─── 8. OTHER QUICK WINS ─────────────────────────────────────

/*
   - <a target="_blank" rel="noopener noreferrer">  (prevents window.opener abuse)
   - <iframe sandbox="allow-scripts" src="untrusted.html">   (isolate 3rd-party/user content)
   - Subresource Integrity: <script src="cdn/lib.js" integrity="sha384-..." crossorigin>
   - Don't log tokens/PII to the console or analytics
   - Keep dependencies patched (npm audit, Dependabot); 3rd-party scripts run with full access
*/
console.log("pwned?", window.__pwned === true); // Output: pwned? false  (jsdom doesn't load images; a real browser WOULD run the onerror in §1)
