/*
 * ============================================================
 *  CH 10 - Authentication: Sessions vs JWT (+ Refresh Tokens, RBAC)
 * ============================================================
 *
 *  THEORY:
 *  -------
 *  AUTHENTICATION (AuthN) = who are you?   AUTHORIZATION (AuthZ) = what may you do?
 *
 *  STATEFUL SESSIONS                        STATELESS JWT
 *  ┌──────────────────────────────────────┬────────────────────────────────────┐
 *  │ server stores session {userId, ...}  │ server stores nothing per user     │
 *  │ client holds random session id in a  │ client holds a SIGNED token with   │
 *  │ HttpOnly cookie                      │ claims {sub, role, exp}            │
 *  │ logout/revoke = delete session  ✓    │ revoke is hard (wait for exp, or   │
 *  │                                      │ keep a denylist)                   │
 *  │ needs shared store (Redis) to scale  │ any server with the key can verify │
 *  │ classic web apps                     │ APIs, microservices, mobile        │
 *  └──────────────────────────────────────┴────────────────────────────────────┘
 *
 *  JWT ANATOMY:  base64url(header) . base64url(payload) . base64url(signature)
 *    header  {"alg":"HS256","typ":"JWT"}
 *    payload {"sub":"42","role":"admin","iat":..., "exp":...}   ← NOT encrypted!
 *    signature = HMAC-SHA256(header.payload, SECRET)
 *
 *  ACCESS + REFRESH TOKEN PATTERN:
 *   - access token: short-lived (5–15 min), sent as Authorization: Bearer
 *   - refresh token: long-lived, opaque, stored server-side (hashed), sent
 *     only to /auth/refresh in an HttpOnly cookie; ROTATE on every use and
 *     detect reuse (stolen token) → revoke the whole family.
 *
 *  KEY POINTS:
 *  -----------
 *  - Never put secrets/PII in a JWT payload — anyone can base64-decode it.
 *  - Verify: signature (constant-time), alg (no "none"!), exp, iss, aud.
 *  - Cookies: HttpOnly + Secure + SameSite=Lax/Strict; tokens in
 *    localStorage are readable by any XSS.
 *  - In production use a vetted library (jose, jsonwebtoken, passport,
 *    Auth.js/Lucia) — this file implements JWT by hand to TEACH it.
 * ============================================================
 */

const crypto = require("node:crypto");

const SECRET = crypto.randomBytes(32); // load from a secret manager in real life

// ─── 1. JWT FROM SCRATCH (HS256) ─────────────────────────────

const b64url = (input) => Buffer.from(input).toString("base64url");
const fromB64url = (str) => JSON.parse(Buffer.from(str, "base64url").toString("utf8"));

function signJwt(payload, { expiresInSec = 900, issuer = "learning-api" } = {}) {
  const header = { alg: "HS256", typ: "JWT" };
  const now = Math.floor(Date.now() / 1000);
  const body = { ...payload, iat: now, exp: now + expiresInSec, iss: issuer };
  const unsigned = `${b64url(JSON.stringify(header))}.${b64url(JSON.stringify(body))}`;
  const signature = crypto.createHmac("sha256", SECRET).update(unsigned).digest("base64url");
  return `${unsigned}.${signature}`;
}

function verifyJwt(token, { issuer = "learning-api" } = {}) {
  const parts = token.split(".");
  if (parts.length !== 3) throw new Error("Malformed token");
  const [h, p, sig] = parts;
  const header = fromB64url(h);
  if (header.alg !== "HS256") throw new Error(`Unexpected alg ${header.alg}`); // blocks alg:"none" attacks

  const expected = crypto.createHmac("sha256", SECRET).update(`${h}.${p}`).digest();
  const given = Buffer.from(sig, "base64url");
  if (given.length !== expected.length || !crypto.timingSafeEqual(given, expected)) {
    throw new Error("Invalid signature");
  }
  const payload = fromB64url(p);
  if (payload.iss !== issuer) throw new Error("Wrong issuer");
  if (Math.floor(Date.now() / 1000) >= payload.exp) throw new Error("Token expired");
  return payload;
}

const token = signJwt({ sub: "user_42", role: "admin" });
console.log(token.split(".").length);            // Output: 3
console.log(verifyJwt(token).sub);               // Output: user_42

// The payload is merely ENCODED — anyone can read it:
console.log(fromB64url(token.split(".")[1]).role); // Output: admin

// ─── 2. TAMPERING & EXPIRY ARE DETECTED ──────────────────────

const [h, , s] = token.split(".");
const forgedPayload = b64url(JSON.stringify({ sub: "user_42", role: "superadmin", exp: 9999999999, iss: "learning-api" }));
for (const [label, t] of [
  ["tampered payload", `${h}.${forgedPayload}.${s}`],
  ["alg none", `${b64url('{"alg":"none"}')}.${forgedPayload}.`],
  ["expired", signJwt({ sub: "x" }, { expiresInSec: -10 })],
]) {
  try {
    verifyJwt(t);
  } catch (e) {
    console.log(`${label}: ${e.message}`);
  }
}
// Output: tampered payload: Invalid signature
//         alg none: Unexpected alg none
//         expired: Token expired

// ─── 3. SESSION-BASED AUTH ───────────────────────────────────

const sessions = new Map(); // in production: Redis with TTL
function createSession(userId) {
  const sid = crypto.randomBytes(32).toString("base64url"); // unguessable
  sessions.set(sid, { userId, createdAt: Date.now() });
  const cookie = `sid=${sid}; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=86400`;
  return { sid, cookie };
}
function getSessionUser(cookieHeader) {
  const sid = /(?:^|;\s*)sid=([^;]+)/.exec(cookieHeader ?? "")?.[1];
  return sid ? sessions.get(sid)?.userId ?? null : null;
}
function destroySession(sid) {
  sessions.delete(sid); // instant logout / revocation ✓
}

const { sid, cookie } = createSession("user_7");
console.log(cookie.includes("HttpOnly"), getSessionUser(`theme=dark; sid=${sid}`)); // Output: true user_7
destroySession(sid);
console.log(getSessionUser(`sid=${sid}`)); // Output: null

// ─── 4. REFRESH TOKEN ROTATION WITH REUSE DETECTION ──────────

const refreshStore = new Map(); // tokenHash → { userId, family, used }
const sha256 = (v) => crypto.createHash("sha256").update(v).digest("hex");

function issueRefresh(userId, family = crypto.randomUUID()) {
  const raw = crypto.randomBytes(32).toString("base64url");
  refreshStore.set(sha256(raw), { userId, family, used: false }); // store only a HASH
  return raw;
}
function rotate(rawRefresh) {
  const record = refreshStore.get(sha256(rawRefresh));
  if (!record) throw new Error("Unknown refresh token");
  if (record.used) {
    // Someone replayed an old token → assume theft, revoke the entire family
    for (const [k, r] of refreshStore) if (r.family === record.family) refreshStore.delete(k);
    throw new Error("Refresh token reuse detected — all sessions revoked");
  }
  record.used = true;
  return {
    accessToken: signJwt({ sub: record.userId }),
    refreshToken: issueRefresh(record.userId, record.family),
  };
}

const r1 = issueRefresh("user_9");
const { refreshToken: r2, accessToken } = rotate(r1);
console.log(verifyJwt(accessToken).sub); // Output: user_9
try {
  rotate(r1); // attacker replays the stolen, already-used token
} catch (e) {
  console.log(e.message); // Output: Refresh token reuse detected — all sessions revoked
}
try {
  rotate(r2); // the legit user's latest token is now revoked too → must log in again
} catch (e) {
  console.log(e.message); // Output: Unknown refresh token
}

// ─── 5. AUTH MIDDLEWARE + ROLE-BASED ACCESS CONTROL ──────────

const PERMISSIONS = {
  admin: ["users:read", "users:write", "orders:refund"],
  support: ["users:read", "orders:refund"],
  member: ["orders:read:own"],
};
function authenticate(req) {
  const header = req.headers.authorization ?? "";
  const [scheme, value] = header.split(" ");
  if (scheme !== "Bearer" || !value) return { status: 401, error: "Missing bearer token" };
  try {
    req.user = verifyJwt(value);
    return null;
  } catch (e) {
    return { status: 401, error: e.message };
  }
}
const authorize = (permission) => (req) =>
  PERMISSIONS[req.user.role]?.includes(permission) ? null : { status: 403, error: `Requires ${permission}` };

function handle(req, ...guards) {
  for (const guard of guards) {
    const failure = guard(req);
    if (failure) return failure;
  }
  return { status: 200, body: `refund issued by ${req.user.sub}` };
}

const supportToken = signJwt({ sub: "agent_1", role: "support" });
const memberToken = signJwt({ sub: "user_3", role: "member" });
console.log(handle({ headers: {} }, authenticate, authorize("orders:refund")));
// Output: { status: 401, error: 'Missing bearer token' }
console.log(handle({ headers: { authorization: `Bearer ${memberToken}` } }, authenticate, authorize("orders:refund")));
// Output: { status: 403, error: 'Requires orders:refund' }
console.log(handle({ headers: { authorization: `Bearer ${supportToken}` } }, authenticate, authorize("orders:refund")));
// Output: { status: 200, body: 'refund issued by agent_1' }

// ─── 6. CHEAT SHEET: WHERE TO STORE TOKENS (browser) ─────────

/*
   ✅ HttpOnly Secure SameSite cookie   – JS can't read it (XSS-safe); add CSRF protection
   ⚠️ memory (JS variable)             – safe from XSS persistence, lost on reload
   ❌ localStorage / sessionStorage     – any injected script can steal it

   OAuth 2.0 / OpenID Connect ("Login with Google"): use Authorization Code + PKCE
   via a library; never implement the crypto yourself in production.
*/
