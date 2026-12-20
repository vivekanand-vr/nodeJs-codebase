/*
 * ============================================================
 *  CH 11 - Password Hashing Done Right
 * ============================================================
 *
 *  THEORY:
 *  -------
 *  NEVER store passwords. Store a one-way, SLOW, SALTED hash and compare
 *  hashes at login.
 *
 *  ┌─────────────────────────┬────────────────────────────────────────────┐
 *  │ Approach                │ Verdict                                    │
 *  ├─────────────────────────┼────────────────────────────────────────────┤
 *  │ plaintext               │ ❌ one DB leak = every account compromised  │
 *  │ encryption (AES)        │ ❌ reversible — the key leaks too          │
 *  │ md5 / sha1 / sha256     │ ❌ FAST → billions of guesses/sec on GPUs  │
 *  │ sha256 + salt           │ ❌ still fast                               │
 *  │ bcrypt                  │ ✅ slow, salted (72-byte input limit)       │
 *  │ scrypt (built into Node)│ ✅ slow + memory-hard                       │
 *  │ argon2id                │ ✅✅ current OWASP first choice (npm argon2)│
 *  └─────────────────────────┴────────────────────────────────────────────┘
 *
 *  TERMS:
 *   SALT   — random per-user value stored WITH the hash; makes identical
 *            passwords hash differently and kills rainbow tables.
 *   PEPPER — optional server-side secret (env/HSM), NOT stored in the DB.
 *   WORK FACTOR — cost parameters; raise them over time as hardware improves
 *            (re-hash on next successful login).
 *
 *  KEY POINTS:
 *  -----------
 *  - Compare with crypto.timingSafeEqual (constant time).
 *  - Store the algorithm + parameters + salt + hash in ONE string so you can
 *    upgrade parameters later:  scrypt$N=16384,r=8,p=1$<salt>$<hash>
 *  - Login errors must not reveal whether the EMAIL exists.
 *  - Rate-limit login attempts (see CH 12) — hashing slows attackers,
 *    rate limiting stops them.
 * ============================================================
 */

const crypto = require("node:crypto");
const { promisify } = require("node:util");
const scrypt = promisify(crypto.scrypt);

async function main() {
  // ─── 1. WHY FAST HASHES ARE BAD ────────────────────────────

  const sha = (s) => crypto.createHash("sha256").update(s).digest("hex");
  console.log(sha("password123") === sha("password123")); // Output: true — same input, same hash → rainbow tables work
  let t = performance.now();
  for (let i = 0; i < 100_000; i++) sha("guess" + i);
  const shaMs = performance.now() - t;
  console.log("100k SHA-256 guesses in under 1s:", shaMs < 1000); // Output: ... true (attackers do billions on GPUs)

  // ─── 2. SCRYPT HASH WITH SALT & PARAMETERS ─────────────────

  const PARAMS = { N: 2 ** 14, r: 8, p: 1, keylen: 64 };
  const PEPPER = process.env.PASSWORD_PEPPER ?? "dev-only-pepper"; // from a secret manager in prod

  async function hashPassword(password) {
    const salt = crypto.randomBytes(16);
    const derived = await scrypt(password + PEPPER, salt, PARAMS.keylen, { N: PARAMS.N, r: PARAMS.r, p: PARAMS.p });
    return `scrypt$N=${PARAMS.N},r=${PARAMS.r},p=${PARAMS.p}$${salt.toString("base64")}$${derived.toString("base64")}`;
  }

  async function verifyPassword(password, stored) {
    const [algo, paramStr, saltB64, hashB64] = stored.split("$");
    if (algo !== "scrypt") throw new Error("Unsupported algorithm");
    const params = Object.fromEntries(paramStr.split(",").map((kv) => kv.split("=").map((x, i) => (i ? Number(x) : x))));
    const expected = Buffer.from(hashB64, "base64");
    const derived = await scrypt(password + PEPPER, Buffer.from(saltB64, "base64"), expected.length, params);
    return crypto.timingSafeEqual(derived, expected); // constant-time comparison
  }

  const h1 = await hashPassword("correct horse battery staple");
  const h2 = await hashPassword("correct horse battery staple");
  console.log(h1.startsWith("scrypt$N=16384,r=8,p=1$")); // Output: true
  console.log("same password, different hashes:", h1 !== h2); // Output: same password, different hashes: true
  console.log(await verifyPassword("correct horse battery staple", h1)); // Output: true
  console.log(await verifyPassword("Correct horse battery staple", h1)); // Output: false

  t = performance.now();
  await verifyPassword("x", h1);
  console.log("one scrypt verify is deliberately slow (>5ms):", performance.now() - t > 5); // Output: ... true

  // ─── 3. A SAFE LOGIN FLOW ──────────────────────────────────

  const usersByEmail = new Map([["ana@dev.io", { id: 1, email: "ana@dev.io", passwordHash: h1 }]]);
  const DUMMY_HASH = await hashPassword("dummy-password-for-timing");

  async function login(email, password) {
    const user = usersByEmail.get(email.trim().toLowerCase());
    // Always run a hash comparison, even for unknown emails, so response
    // TIME doesn't reveal which emails are registered.
    const ok = await verifyPassword(password, user?.passwordHash ?? DUMMY_HASH);
    if (!user || !ok) return { status: 401, error: "Invalid email or password" }; // same message for both cases
    return { status: 200, userId: user.id };
  }
  console.log(await login("ANA@dev.io ", "correct horse battery staple")); // Output: { status: 200, userId: 1 }
  console.log(await login("ana@dev.io", "wrong"));                        // Output: { status: 401, error: 'Invalid email or password' }
  console.log(await login("nobody@dev.io", "whatever"));                  // Output: { status: 401, error: 'Invalid email or password' }

  // ─── 4. UPGRADING PARAMETERS (rehash on login) ─────────────

  function needsRehash(stored) {
    return !stored.startsWith(`scrypt$N=${PARAMS.N},r=${PARAMS.r},p=${PARAMS.p}$`);
  }
  const legacy = h1.replace("N=16384", "N=8192"); // pretend it's an old, weaker hash
  console.log("legacy hash needs upgrade:", needsRehash(legacy)); // Output: legacy hash needs upgrade: true

  // ─── 5. PASSWORD POLICY (NIST 800-63B style) ───────────────

  const COMMON = new Set(["password", "123456", "qwerty", "password123", "iloveyou"]);
  function validatePassword(pw, { email } = {}) {
    const problems = [];
    if (pw.length < 12) problems.push("use at least 12 characters");
    if (pw.length > 128) problems.push("too long");
    if (COMMON.has(pw.toLowerCase())) problems.push("too common");
    if (email && pw.toLowerCase().includes(email.split("@")[0].toLowerCase())) problems.push("must not contain your email name");
    return problems;
  }
  console.log(validatePassword("password123"));                          // Output: [ 'use at least 12 characters', 'too common' ]
  console.log(validatePassword("ana-loves-node-2025", { email: "ana@dev.io" })); // Output: [ 'must not contain your email name' ]
  console.log(validatePassword("purple-tractor-sings-loudly"));          // Output: []
  // Modern guidance: favour LENGTH + breached-password checks (HaveIBeenPwned k-anonymity API)
  // over forced symbol/number rules and periodic resets.

  // ─── 6. SECURE RESET TOKENS ────────────────────────────────

  const resetToken = crypto.randomBytes(32).toString("base64url"); // email this to the user
  const storedReset = { tokenHash: crypto.createHash("sha256").update(resetToken).digest("hex"), expiresAt: Date.now() + 15 * 60_000 };
  const presented = resetToken;
  const valid =
    crypto.createHash("sha256").update(presented).digest("hex") === storedReset.tokenHash && Date.now() < storedReset.expiresAt;
  console.log("reset token valid (single use, 15 min):", valid); // Output: reset token valid (single use, 15 min): true

  // ─── 7. LIBRARIES (reference) ──────────────────────────────

  /*
     npm i argon2
     const hash = await argon2.hash(pw, { type: argon2.argon2id, memoryCost: 19456, timeCost: 2 });
     const ok = await argon2.verify(hash, pw);

     npm i bcrypt
     const hash = await bcrypt.hash(pw, 12);   // cost 12 ≈ 250ms
     const ok = await bcrypt.compare(pw, hash);
  */
}

main();
