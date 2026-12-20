/*
 * ============================================================
 *  CH 08 - process: env, argv, exit codes, signals & shutdown
 * ============================================================
 *
 *  Try:  node "CH 08-processAndSignals.js" --port=4000 --verbose
 *
 *  THEORY:
 *  -------
 *  `process` is a global EventEmitter describing the running program.
 *  ┌──────────────────────────┬──────────────────────────────────────────┐
 *  │ process.env              │ environment variables (ALWAYS strings)   │
 *  │ process.argv             │ [node path, script path, ...user args]   │
 *  │ process.exitCode / exit()│ exit status (0 = success, ≠0 = failure)  │
 *  │ process.pid / platform   │ process id / OS                          │
 *  │ process.cwd()            │ current working directory                │
 *  │ process.uptime()         │ seconds since start                      │
 *  │ process.hrtime.bigint()  │ high-resolution timer (ns)               │
 *  │ process.memoryUsage()    │ rss / heap stats                         │
 *  │ process.stdin/out/err    │ standard streams                         │
 *  │ process.on("SIGTERM")    │ OS signals                               │
 *  └──────────────────────────┴──────────────────────────────────────────┘
 *
 *  SIGNALS YOU MUST KNOW:
 *   SIGINT  — Ctrl+C in a terminal
 *   SIGTERM — "please stop": sent by Docker/Kubernetes/PM2/systemd
 *   SIGKILL — immediate kill, CANNOT be caught (sent if you're too slow)
 *
 *  GRACEFUL SHUTDOWN (Kubernetes sends SIGTERM, waits ~30s, then SIGKILL):
 *   1. stop accepting new connections (server.close())
 *   2. finish in-flight requests
 *   3. close DB pools / queues / flush logs
 *   4. exit with code 0 — or force-exit after a timeout
 *
 *  KEY POINTS:
 *  -----------
 *  - Prefer `process.exitCode = 1` over process.exit(1): exit() kills the
 *    process immediately and may drop pending writes (logs!).
 *  - Validate env vars at startup (fail fast) — see Module_10 CH 11.
 *  - Node 20.6+: `node --env-file=.env app.js` loads .env without dotenv.
 * ============================================================
 */

const http = require("node:http");
const { parseArgs } = require("node:util");

async function main() {
  // ─── 1. COMMAND-LINE ARGUMENTS ─────────────────────────────

  console.log(process.argv.length >= 2); // Output: true  ([node, script, ...args])
  const { values } = parseArgs({
    args: process.argv.slice(2),
    options: {
      port: { type: "string", default: "3000" },
      verbose: { type: "boolean", short: "v", default: false },
    },
    strict: false,
  });
  console.log("port:", Number(values.port), "verbose:", values.verbose); // Output: port: 3000 verbose: false (no flags)

  // ─── 2. ENVIRONMENT VARIABLES ──────────────────────────────

  process.env.FEATURE_FLAG = true;            // ⚠️ coerced to a STRING
  console.log(typeof process.env.FEATURE_FLAG, process.env.FEATURE_FLAG); // Output: string true
  process.env.MAX_CONN = "25";
  const maxConn = Number.parseInt(process.env.MAX_CONN ?? "10", 10);
  console.log(maxConn + 1);                   // Output: 26
  const isProd = process.env.NODE_ENV === "production";
  console.log("production?", isProd);         // Output: production? false
  delete process.env.FEATURE_FLAG;

  function requireEnv(name, fallback) {
    const v = process.env[name] ?? fallback;
    if (v === undefined) throw new Error(`Missing required env var ${name}`);
    return v;
  }
  try {
    requireEnv("DATABASE_URL_THAT_IS_NOT_SET");
  } catch (e) {
    console.log(e.message); // Output: Missing required env var DATABASE_URL_THAT_IS_NOT_SET
  }

  // ─── 3. PROCESS INFO & TIMING ──────────────────────────────

  console.log(typeof process.pid, typeof process.cwd()); // Output: number string
  const t0 = process.hrtime.bigint();
  for (let i = 0; i < 1e6; i++);
  const elapsedNs = process.hrtime.bigint() - t0;
  console.log("elapsed is bigint ns:", typeof elapsedNs); // Output: elapsed is bigint ns: bigint

  // ─── 4. STANDARD STREAMS ───────────────────────────────────

  process.stdout.write("no newline added → ");
  process.stdout.write("see?\n");             // Output: no newline added → see?
  // console.error / process.stderr → logs that shouldn't mix with program output (pipes!)

  // ─── 5. EXIT CODES ─────────────────────────────────────────

  /*
     0   success              1  uncaught error / general failure
     2   misuse (bad CLI args) 130 terminated by Ctrl+C (128 + SIGINT 2)
     137 killed by SIGKILL (128 + 9) — often an OOM kill in containers!
     143 SIGTERM (128 + 15)
  */
  const { spawnSync } = require("node:child_process");
  const child = spawnSync(process.execPath, ["-e", "process.exitCode = 3"]);
  console.log("child exit status:", child.status); // Output: child exit status: 3

  // ─── 6. GLOBAL ERROR HANDLERS (last line of defence) ───────

  process.on("unhandledRejection", (reason) => {
    console.log("unhandledRejection:", reason.message); // log, alert, then usually crash
  });
  Promise.reject(new Error("forgot a .catch()")); // Output: unhandledRejection: forgot a .catch()
  await new Promise((r) => setTimeout(r, 10));
  // process.on("uncaughtException", (err) => { log(err); process.exit(1); }) — never "keep going"

  // ─── 7. GRACEFUL SHUTDOWN OF AN HTTP SERVER ────────────────

  const inFlight = new Set();
  const server = http.createServer(async (req, res) => {
    inFlight.add(res);
    res.on("finish", () => inFlight.delete(res));
    await new Promise((r) => setTimeout(r, 100)); // slow request
    res.end("done");
  });
  await new Promise((r) => server.listen(0, r));
  const { port } = server.address();

  let shuttingDown = false;
  function shutdown(signal) {
    if (shuttingDown) return;
    shuttingDown = true;
    console.log(`${signal} received: closing server (in-flight: ${inFlight.size})`);
    const force = setTimeout(() => {
      console.log("forcing exit");
      process.exit(1);
    }, 5_000).unref();
    server.close(() => {
      // DB pool.end(), queue.close(), logger.flush() would go here
      clearTimeout(force);
      console.log("server closed cleanly; exiting with code 0");
      process.exitCode = 0;
    });
    server.closeIdleConnections?.();
  }
  process.once("SIGTERM", () => shutdown("SIGTERM"));
  process.once("SIGINT", () => shutdown("SIGINT"));

  const pending = fetch(`http://127.0.0.1:${port}/slow`).then((r) => r.text());
  await new Promise((r) => setTimeout(r, 20));
  process.emit("SIGTERM"); // simulate `docker stop` / Kubernetes (portable across OSes)
  console.log("in-flight request still completed:", await pending);
  // Output: SIGTERM received: closing server (in-flight: 1)
  //         in-flight request still completed: done
  //         server closed cleanly; exiting with code 0
}

main();
