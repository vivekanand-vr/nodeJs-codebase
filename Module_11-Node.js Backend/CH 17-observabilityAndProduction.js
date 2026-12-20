/*
 * ============================================================
 *  CH 17 - Observability & Production Readiness
 * ============================================================
 *
 *  THEORY:
 *  -------
 *  OBSERVABILITY = being able to answer "what is my system doing and why?"
 *  from the outside. Three pillars:
 *  ┌──────────┬─────────────────────────────────────┬──────────────────────────┐
 *  │ LOGS     │ discrete events, structured (JSON)  │ pino, winston → Loki/ELK │
 *  │ METRICS  │ numbers over time (rate, latency    │ Prometheus, Datadog      │
 *  │          │ percentiles, errors, saturation)    │                          │
 *  │ TRACES   │ one request's path across services  │ OpenTelemetry → Jaeger,  │
 *  │          │                                     │ Tempo, Honeycomb         │
 *  └──────────┴─────────────────────────────────────┴──────────────────────────┘
 *  Glue them together with a CORRELATION / TRACE ID on every log line
 *  (Module_04's template does this with a correlation middleware).
 *
 *  GOLDEN SIGNALS (Google SRE): latency · traffic · errors · saturation
 *
 *  PRODUCTION CHECKLIST:
 *   ✔ structured logs with levels, no secrets   ✔ /healthz (liveness) & /readyz (readiness)
 *   ✔ graceful shutdown on SIGTERM (CH 08)      ✔ config from env, validated at boot
 *   ✔ timeouts on every outbound call           ✔ rate limits & body limits (CH 12)
 *   ✔ process manager / container restarts      ✔ metrics + alerts on SLOs
 *   ✔ NODE_ENV=production, `npm ci --omit=dev`  ✔ run as non-root in Docker
 *
 *  KEY POINTS:
 *  -----------
 *  - AsyncLocalStorage carries request context (ids, user) through async
 *    calls without passing it as a parameter everywhere.
 *  - Log at the edges (request in/out, errors), not in every function.
 *  - Liveness ≠ readiness: a pod can be alive but not ready (DB down).
 * ============================================================
 */

const http = require("node:http");
const { AsyncLocalStorage } = require("node:async_hooks");
const { randomUUID } = require("node:crypto");

// ─── 1. STRUCTURED LOGGER WITH LEVELS & CONTEXT ──────────────

const requestContext = new AsyncLocalStorage();
const LEVELS = { debug: 10, info: 20, warn: 30, error: 40 };
const output = []; // captured instead of stdout so the demo can print a summary

function createLogger({ level = "info", base = {} } = {}) {
  const log = (lvl) => (msg, fields = {}) => {
    if (LEVELS[lvl] < LEVELS[level]) return;
    const ctx = requestContext.getStore() ?? {};
    const line = { time: new Date().toISOString(), level: lvl, msg, ...base, ...ctx, ...fields };
    if (fields.err instanceof Error) line.err = { name: fields.err.name, message: fields.err.message }; // no stack to clients; full stack in logs is fine
    output.push(line);
  };
  return { debug: log("debug"), info: log("info"), warn: log("warn"), error: log("error") };
}
const logger = createLogger({ level: "info", base: { service: "orders-api", env: "production" } });

// ─── 2. METRICS: COUNTERS & LATENCY HISTOGRAM ────────────────

const metrics = {
  requests: new Map(), // "GET /orders 200" → count
  durations: [],
  inc(key) {
    this.requests.set(key, (this.requests.get(key) ?? 0) + 1);
  },
  percentile(p) {
    const sorted = [...this.durations].sort((a, b) => a - b);
    return sorted[Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length))] ?? 0;
  },
  toPrometheus() {
    return [...this.requests]
      .map(([k, v]) => {
        const [method, route, status] = k.split(" ");
        return `http_requests_total{method="${method}",route="${route}",status="${status}"} ${v}`;
      })
      .join("\n");
  },
};

// ─── 3. A SERVICE WITH CORRELATION IDs, HEALTH & READINESS ───

let dbReady = true;
const fakeDb = {
  async findOrder(id) {
    logger.debug("db query", { id }); // filtered out at level=info
    await new Promise((r) => setTimeout(r, 5 + Math.random() * 20));
    if (id === "boom") throw new Error("connection reset");
    return { id, total: 499 };
  },
};

const server = http.createServer((req, res) => {
  const correlationId = req.headers["x-correlation-id"] ?? randomUUID();
  const start = performance.now();
  res.setHeader("x-correlation-id", correlationId);

  requestContext.run({ correlationId, path: req.url }, async () => {
    let route = "unknown";
    try {
      if (req.url === "/healthz") {
        route = "/healthz";
        return res.writeHead(200).end("ok"); // liveness: process is up
      }
      if (req.url === "/readyz") {
        route = "/readyz";
        return res.writeHead(dbReady ? 200 : 503).end(dbReady ? "ready" : "db unavailable"); // readiness
      }
      if (req.url === "/metrics") {
        route = "/metrics";
        return res.writeHead(200, { "Content-Type": "text/plain" }).end(metrics.toPrometheus());
      }
      const m = req.url.match(/^\/orders\/(\w+)$/);
      if (m) {
        route = "/orders/:id";
        const order = await fakeDb.findOrder(m[1]); // logs inside still know the correlationId!
        return res.writeHead(200, { "Content-Type": "application/json" }).end(JSON.stringify(order));
      }
      res.writeHead(404).end();
    } catch (err) {
      logger.error("request failed", { err });
      res.writeHead(500, { "Content-Type": "application/json" }).end(JSON.stringify({ error: "Internal Server Error", correlationId }));
    } finally {
      const ms = performance.now() - start;
      metrics.durations.push(ms);
      metrics.inc(`${req.method} ${route} ${res.statusCode}`);
      if (route !== "/metrics") logger.info("request completed", { method: req.method, route, status: res.statusCode, ms: Math.round(ms) });
    }
  });
});

async function main() {
  await new Promise((r) => server.listen(0, r));
  const base = `http://127.0.0.1:${server.address().port}`;

  // ─── 4. GENERATE TRAFFIC ───────────────────────────────────

  await Promise.all(Array.from({ length: 8 }, (_, i) => fetch(`${base}/orders/A${i}`).then((r) => r.text())));
  const failed = await fetch(`${base}/orders/boom`, { headers: { "x-correlation-id": "trace-123" } });
  console.log(failed.status, await failed.json()); // Output: 500 { error: 'Internal Server Error', correlationId: 'trace-123' }

  // ─── 5. LOGS: EVERY LINE FOR A REQUEST SHARES ITS ID ───────

  const traceLines = output.filter((l) => l.correlationId === "trace-123").map((l) => `${l.level}:${l.msg}`);
  console.log(traceLines); // Output: [ 'error:request failed', 'info:request completed' ]
  console.log(output.some((l) => l.level === "debug")); // Output: false (below configured level)
  console.log(Object.keys(output[0]).slice(0, 5)); // Output: [ 'time', 'level', 'msg', 'service', 'env' ]

  // ─── 6. HEALTH vs READINESS ────────────────────────────────

  console.log((await fetch(`${base}/healthz`)).status, (await fetch(`${base}/readyz`)).status); // Output: 200 200
  dbReady = false; // e.g. DB connection lost → load balancer stops sending traffic, but don't restart the pod
  console.log((await fetch(`${base}/healthz`)).status, (await fetch(`${base}/readyz`)).status); // Output: 200 503

  // ─── 7. METRICS ────────────────────────────────────────────

  const prom = await (await fetch(`${base}/metrics`)).text();
  console.log(prom.split("\n").find((l) => l.includes('status="200"') && l.includes("/orders/:id")));
  // Output: http_requests_total{method="GET",route="/orders/:id",status="200"} 8
  console.log("p50 <= p99:", metrics.percentile(50) <= metrics.percentile(99)); // Output: p50 <= p99: true

  // ─── 8. PROCESS-LEVEL SIGNALS ──────────────────────────────

  const mem = process.memoryUsage();
  logger.info("process stats", { rssMb: Math.round(mem.rss / 1e6), heapMb: Math.round(mem.heapUsed / 1e6), uptimeS: Math.round(process.uptime()) });
  console.log(output.at(-1).msg); // Output: process stats

  server.close();

  // ─── 9. PRODUCTION DOCKERFILE (reference) ──────────────────

  /*
     # --- build stage ---
     FROM node:22-alpine AS build
     WORKDIR /app
     COPY package*.json ./
     RUN npm ci
     COPY . .
     RUN npm run build && npm prune --omit=dev

     # --- runtime stage ---
     FROM node:22-alpine
     ENV NODE_ENV=production
     WORKDIR /app
     COPY --from=build /app/node_modules ./node_modules
     COPY --from=build /app/dist ./dist
     USER node                                   # never run as root
     EXPOSE 3000
     HEALTHCHECK CMD wget -qO- http://localhost:3000/healthz || exit 1
     CMD ["node", "dist/server.js"]              # exec form → receives SIGTERM directly
  */

  // ─── 10. OPENTELEMETRY (reference) ─────────────────────────

  /*
     // tracing.js — load first:  node --import ./tracing.js dist/server.js
     const { NodeSDK } = require("@opentelemetry/sdk-node");
     const { getNodeAutoInstrumentations } = require("@opentelemetry/auto-instrumentations-node");
     new NodeSDK({ instrumentations: [getNodeAutoInstrumentations()] }).start();
     // → automatic spans for http, express, pg, redis... exported to your tracing backend
  */
}

main();
