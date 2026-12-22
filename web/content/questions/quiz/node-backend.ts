import { bank } from "./define.ts";

const { lesson, list } = bank("node-backend");
export default list;
let q;

q = lesson("node-runtime/node-architecture");
q.p(
  2,
  "Match each part of Node with its role.",
  [
    ["V8", "Runs the JavaScript"],
    ["libuv", "Event loop and async I/O"],
    ["Thread pool", "File system and some crypto work"],
  ],
  "Node combines an engine with an I/O library.",
);
q.t(1, "Your JavaScript in Node runs on one main thread by default.", true, "Concurrency comes from non-blocking I/O.");
q.s(
  2,
  "Which work is the worst for a single Node process?",
  ["Long CPU-bound loops", "Many idle connections", "Reading files asynchronously", "Waiting on a database"],
  "CPU work blocks the event loop.",
);

q = lesson("node-runtime/node-event-loop-phases");
q.s(
  3,
  "What does this print in Node?",
  ["tick promise timeout", "promise tick timeout", "timeout tick promise", "tick timeout promise"],
  "In a CommonJS script, `process.nextTick` runs before promise callbacks, and both before timers.",
  {
    code: `
setTimeout(() => console.log("timeout"), 0);
Promise.resolve().then(() => console.log("promise"));
process.nextTick(() => console.log("tick"));`,
  },
);
q.s(
  3,
  "Inside an I/O callback, which fires first?",
  ["setImmediate", "setTimeout 0", "They fire together", "Neither runs"],
  "The check phase follows the poll phase.",
);
q.p(
  3,
  "Match each event loop phase with what runs there.",
  [
    ["timers", "setTimeout callbacks"],
    ["poll", "I/O callbacks"],
    ["check", "setImmediate callbacks"],
    ["close", "close events"],
  ],
  "The loop visits the phases in order.",
);

q = lesson("node-runtime/modules-and-npm");
q.s(
  1,
  "Which file lists a project's dependencies?",
  ["package.json", "node_modules", ".npmrc", "tsconfig.json"],
  "The lock file records the exact versions.",
);
q.s(
  2,
  "What does `^1.4.0` allow?",
  ["Any 1.x.y from 1.4.0", "Only 1.4.x", "Any version above 1.4.0", "Exactly 1.4.0"],
  "A caret allows minor and patch updates.",
);
q.f(
  2,
  "Install exactly what the lock file says, as in CI.",
  `
npm ___`,
  ["ci", "install", "update", "audit"],
  "`npm ci` fails if package.json and the lock file disagree.",
);

q = lesson("core-modules/event-emitter");
q.f(
  1,
  "Subscribe to the event.",
  `
const { EventEmitter } = require("node:events");
const bus = new EventEmitter();
bus.___("hi", (n) => console.log(n));
bus.emit("hi", "Ann");`,
  ["on", "emit", "listen", "subscribe"],
  "`on` registers a listener.",
);
q.s(
  2,
  "What happens when an emitter emits `error` with no listener?",
  ["It throws", "Nothing", "It is logged quietly", "It retries"],
  "Always listen for `error`.",
);
q.t(2, "`emit` calls the listeners synchronously, in registration order.", true, "It does not queue them.");

q = lesson("core-modules/fs-and-path");
q.f(
  1,
  "Join path segments safely.",
  `
const path = require("node:path");
path.___("data", "users.json");`,
  ["join", "concat", "add", "merge"],
  "`join` uses the platform's separator.",
);
q.s(
  2,
  "Why avoid `readFileSync` in a request handler?",
  ["It blocks every other request", "It is deprecated", "It cannot read text", "It leaks memory"],
  "Synchronous I/O stops the event loop.",
);
q.m(
  2,
  "Which module paths give the promise-based fs API?",
  ["node:fs/promises", 'require("node:fs").promises'],
  ["node:fs/async", "node:promises"],
  "Both expose the same functions.",
);

q = lesson("core-modules/buffer");
q.s(
  2,
  "What is a Buffer?",
  ["A fixed-size sequence of bytes", "A queue of events", "A string cache", "A stream"],
  "It holds raw binary data.",
);
q.s(2, "What does this print in Node?", ["aGk=", "hi", "6869", "104,105"], 'The bytes of "hi" encoded in base64.', {
  code: `console.log(Buffer.from("hi").toString("base64"));`,
  prints: "aGk=",
});
q.t(
  3,
  "A string's `length` always equals its UTF-8 byte length.",
  false,
  "Non-ASCII characters take more bytes; use `Buffer.byteLength`.",
);

q = lesson("core-modules/streams-and-backpressure");
q.p(
  2,
  "Match each stream type with an example.",
  [
    ["Readable", "A file being read"],
    ["Writable", "An HTTP response"],
    ["Duplex", "A TCP socket"],
    ["Transform", "Gzip compression"],
  ],
  "Streams handle data in chunks.",
);
q.s(
  3,
  "What does a `false` return from `write()` mean?",
  ["Wait for drain before writing more", "The data was lost", "The stream closed", "An error was thrown"],
  "This is backpressure.",
);
q.t(2, "`pipeline()` forwards errors and cleans up all streams.", true, "Plain `pipe` does not.");

q = lesson("core-modules/process-and-signals");
q.f(
  1,
  "Read an environment variable.",
  `
const port = process.___.PORT;`,
  ["env", "argv", "vars", "config"],
  "`process.env` holds environment variables.",
);
q.s(
  2,
  "Which signal usually asks a container to shut down gracefully?",
  ["SIGTERM", "SIGKILL", "SIGSTOP", "SIGSEGV"],
  "SIGKILL cannot be handled.",
);
q.m(
  2,
  "Good steps on graceful shutdown?",
  ["Stop accepting new requests", "Finish in-flight work", "Close database connections"],
  ["Call process.exit immediately", "Ignore the signal"],
  "Then let the process end.",
);

q = lesson("http-and-rest/http-fundamentals");
q.p(
  1,
  "Match each status code with its meaning.",
  [
    ["200", "OK"],
    ["201", "Created"],
    ["404", "Not found"],
    ["500", "Server error"],
  ],
  "2xx success, 4xx client, 5xx server.",
);
q.s(
  2,
  "Which status fits a request without valid credentials?",
  ["401", "403", "400", "409"],
  "403 means you are known but not allowed.",
);
q.m(2, "Which methods are idempotent?", ["GET", "PUT", "DELETE"], ["POST"], "Repeating them leaves the same state.");

q = lesson("http-and-rest/plain-rest-api");
q.p(
  2,
  "Match each action with the method and path.",
  [
    ["List users", "GET /users"],
    ["Create a user", "POST /users"],
    ["Replace user 1", "PUT /users/1"],
    ["Remove user 1", "DELETE /users/1"],
  ],
  "Resources are nouns; methods are verbs.",
);
q.s(
  2,
  "With the plain `http` module, how do you get a POST body?",
  ["Collect the request's data chunks", "Read req.body", "Read req.query", "Call req.json()"],
  "The request is a readable stream.",
);
q.f(
  2,
  "Declare the response type.",
  `
res.writeHead(200, { "___": "application/json" });`,
  ["Content-Type", "Accept", "Content-Length", "Type"],
  "`Accept` is sent by clients.",
);

q = lesson("http-and-rest/express-server");
q.f(
  1,
  "Parse JSON request bodies.",
  `
app.use(express.___());`,
  ["json", "body", "parse", "text"],
  "It fills `req.body`.",
);
q.s(2, "How many parameters mark an Express error handler?", ["4", "3", "2", "1"], "`(err, req, res, next)`.");
q.t(
  2,
  "Middleware that neither responds nor calls `next()` leaves the request hanging.",
  true,
  "The chain stops there.",
);

q = lesson("production-express-ts/express-typescript-template");
q.m(
  2,
  "Which belong in a production Express setup?",
  ["Input validation", "Central error handling", "Structured logging"],
  ["Secrets committed to git", "Stack traces sent to clients"],
  "Configuration comes from the environment.",
);
q.s(
  2,
  "Why split routes, controllers and services?",
  [
    "To keep responsibilities separate and testable",
    "Express requires it",
    "It makes requests faster",
    "To avoid TypeScript",
  ],
  "Business logic stays independent of HTTP.",
);
q.t(
  2,
  "Validating environment variables at startup makes misconfiguration fail early.",
  true,
  "Better than failing on the first request.",
);

q = lesson("auth-and-security/auth-sessions-and-jwt");
q.s(
  2,
  "What protects a JWT from being altered?",
  ["Its signature", "Base64 encoding", "Its length", "HTTP headers"],
  "The payload is readable by anyone, but changes break the signature.",
);
q.t(2, "Data in a JWT payload is encrypted by default.", false, "It is only encoded. Do not put secrets in it.");
q.m(
  3,
  "Which make a session cookie safer?",
  ["HttpOnly", "Secure", "SameSite"],
  ["A long plain-text password inside", "No expiry"],
  "They limit script access, transport and cross-site sending.",
);

q = lesson("auth-and-security/password-hashing");
q.s(
  2,
  "Which is suitable for storing passwords?",
  ["argon2 or bcrypt", "MD5", "SHA-256 alone", "Base64"],
  "Password hashes are deliberately slow and salted.",
);
q.t(2, "A unique salt per password defeats precomputed lookup tables.", true, "Equal passwords get different hashes.");
q.f(
  3,
  "Compare secrets without leaking timing.",
  `
const crypto = require("node:crypto");
crypto.___(Buffer.from("a"), Buffer.from("a"));`,
  ["timingSafeEqual", "equals", "compare", "strictEqual"],
  "A constant-time comparison hides how many bytes matched.",
);

q = lesson("auth-and-security/security-owasp");
q.s(
  2,
  "How do you prevent SQL injection?",
  ["Parameterised queries", "Longer passwords", "HTTPS", "Minifying code"],
  "Data is never parsed as SQL.",
);
q.p(
  2,
  "Match each attack with a defence.",
  [
    ["SQL injection", "Parameterised queries"],
    ["XSS", "Escape output"],
    ["CSRF", "SameSite cookies or tokens"],
    ["Brute force", "Rate limiting"],
  ],
  "Defend in layers.",
);
q.t(2, "Client-side validation is enough to protect a server.", false, "Attackers call the server directly.");

q = lesson("data-and-caching/databases-sql-and-nosql");
q.s(
  2,
  "What does a database index trade?",
  ["Faster reads for slower writes and more space", "Faster writes for slower reads", "Security for speed", "Nothing"],
  "The index must be updated on every write.",
);
q.m(
  2,
  "Which are ACID properties?",
  ["Atomicity", "Consistency", "Isolation", "Durability"],
  ["Availability", "Caching"],
  "Transactions provide them.",
);
q.s(
  2,
  "What is the N+1 query problem?",
  ["One query per row after the first query", "A missing primary key", "Too many indexes", "A deadlock"],
  "Join or batch the lookups instead.",
);

q = lesson("data-and-caching/caching-and-queues");
q.s(
  2,
  "What is cache-aside?",
  [
    "Read the cache, on a miss load from the database and store it",
    "Write only to the cache",
    "Never expire entries",
    "Cache in the database",
  ],
  "The application manages the cache.",
);
q.t(2, "A TTL limits how stale a cached value can get.", true, "Expired entries are loaded again.");
q.s(
  2,
  "Why put slow work on a queue?",
  ["To respond quickly and retry in the background", "To run it twice", "To block the request", "To avoid a database"],
  "A worker processes it later.",
);

q = lesson("testing-and-ops/testing-apis");
q.p(
  2,
  "Match each test type with its focus.",
  [
    ["Unit", "One function in isolation"],
    ["Integration", "Parts working together"],
    ["End-to-end", "A whole user flow"],
  ],
  "More unit tests, fewer end-to-end ones.",
);
q.f(
  1,
  "Assert equality with Node's test tools.",
  `
const assert = require("node:assert/strict");
assert.___(1 + 1, 2);`,
  ["equal", "expect", "toBe", "check"],
  "`assert.equal` uses strict equality in strict mode.",
);
q.t(2, "Tests that depend on each other's order are fragile.", true, "Each should set up its own state.");

q = lesson("testing-and-ops/concurrency-workers-and-cluster");
q.s(
  3,
  "What suits heavy CPU work in Node?",
  ["Worker threads", "More promises", "process.nextTick", "setInterval"],
  "Workers run JavaScript on other threads.",
);
q.s(
  3,
  "What does `cluster` do?",
  [
    "Runs several processes sharing a server port",
    "Creates threads sharing memory",
    "Caches responses",
    "Compresses data",
  ],
  "It uses multiple CPU cores.",
);
q.t(
  2,
  "Wrapping a CPU-heavy loop in a promise stops it blocking the event loop.",
  false,
  "The code still runs on the main thread.",
);

q = lesson("testing-and-ops/observability-and-production");
q.p(
  2,
  "Match each signal with what it gives.",
  [
    ["Logs", "Individual events"],
    ["Metrics", "Numbers over time"],
    ["Traces", "A request's path across services"],
  ],
  "These are the three pillars.",
);
q.s(
  2,
  "What should a health check endpoint tell you?",
  ["Whether the instance can serve traffic", "The source code", "All user data", "The git history"],
  "Load balancers use it to route.",
);
q.t(2, "Logging passwords and tokens is acceptable in production.", false, "Redact secrets before logging.");
