/*
 * ============================================================
 *  CH 15 - Testing Node.js APIs (node:test, mocks, integration)
 * ============================================================
 *
 *  Run:  node --test "CH 15-testingApis.test.js"
 *   or:  node "CH 15-testingApis.test.js"
 *
 *  THEORY:
 *  -------
 *  THE TEST PYRAMID
 *            /\        E2E (few)        — real browser/API, slow, brittle
 *           /  \       Integration      — HTTP + DB/services together
 *          /____\      Unit (many)      — pure functions/classes, fast
 *
 *  TOOLS:
 *  ┌────────────────────┬────────────────────────────────────────────────┐
 *  │ node:test (built-in│ describe/it/test, hooks, mocks, coverage       │
 *  │  since Node 18)    │ (--experimental-test-coverage), watch mode     │
 *  │ Vitest / Jest      │ popular runners, snapshot tests, rich mocks    │
 *  │ supertest          │ call an Express app without opening a port     │
 *  │ Testcontainers     │ real Postgres/Redis in Docker for integration  │
 *  │ Playwright         │ E2E for web apps                               │
 *  └────────────────────┴────────────────────────────────────────────────┘
 *
 *  GOOD TESTS ARE: Fast · Isolated · Repeatable · Self-checking · Timely
 *  Structure each test as Arrange → Act → Assert.
 *
 *  KEY POINTS:
 *  -----------
 *  - Test BEHAVIOUR (inputs → outputs), not implementation details.
 *  - Inject dependencies (DB, clock, HTTP client) so tests can fake them.
 *  - Control time & randomness (mock timers, seeded data).
 *  - Each test must clean up (close servers, reset state).
 * ============================================================
 */

const { describe, it, before, after, beforeEach, mock } = require("node:test");
const assert = require("node:assert/strict");
const http = require("node:http");

// ─── 1. CODE UNDER TEST ─────────────────────────────────────────

function applyDiscount(total, code) {
  if (!Number.isFinite(total) || total < 0) throw new RangeError("total must be a non-negative number");
  const codes = { SAVE10: 0.1, HALF: 0.5 };
  const rate = codes[code?.toUpperCase()] ?? 0;
  return Math.round(total * (1 - rate) * 100) / 100;
}

class OrderService {
  constructor({ repo, payments, clock = () => new Date() }) {
    Object.assign(this, { repo, payments, clock });
  }
  async checkout(userId, items) {
    if (!items.length) throw new Error("Cart is empty");
    const total = items.reduce((s, i) => s + i.price * i.qty, 0);
    const charge = await this.payments.charge(userId, total);
    if (!charge.ok) throw new Error("Payment declined");
    return this.repo.save({ userId, total, chargeId: charge.id, createdAt: this.clock().toISOString() });
  }
}

function createApp(service) {
  return http.createServer(async (req, res) => {
    if (req.method === "POST" && req.url === "/checkout") {
      let raw = "";
      for await (const c of req) raw += c;
      try {
        const { userId, items } = JSON.parse(raw);
        const order = await service.checkout(userId, items);
        res.writeHead(201, { "Content-Type": "application/json" }).end(JSON.stringify(order));
      } catch (e) {
        res.writeHead(400, { "Content-Type": "application/json" }).end(JSON.stringify({ error: e.message }));
      }
      return;
    }
    res.writeHead(404).end();
  });
}

// ─── 2. UNIT TESTS — PURE FUNCTIONS ──────────────────────────

describe("applyDiscount", () => {
  it("applies a known code case-insensitively", () => {
    assert.equal(applyDiscount(200, "save10"), 180);
  });
  it("ignores unknown codes", () => {
    assert.equal(applyDiscount(99.99, "BOGUS"), 99.99);
  });
  it("rounds to 2 decimals", () => {
    assert.equal(applyDiscount(10.005, "HALF"), 5);
  });
  it("rejects invalid totals", () => {
    assert.throws(() => applyDiscount(-1), { name: "RangeError" });
    assert.throws(() => applyDiscount(NaN), /non-negative/);
  });
  // Table-driven tests
  for (const [total, code, expected] of [[100, "HALF", 50], [0, "SAVE10", 0], [50, undefined, 50]]) {
    it(`applyDiscount(${total}, ${code}) = ${expected}`, () => assert.equal(applyDiscount(total, code), expected));
  }
});

// ─── 3. UNIT TESTS WITH MOCKS / FAKES ────────────────────────

describe("OrderService.checkout", () => {
  let repo;
  let payments;
  let service;
  beforeEach(() => {
    repo = { save: mock.fn(async (o) => ({ id: "ord_1", ...o })) };              // spy + fake
    payments = { charge: mock.fn(async () => ({ ok: true, id: "ch_1" })) };
    service = new OrderService({ repo, payments, clock: () => new Date("2025-01-01T00:00:00Z") }); // fixed clock
  });

  it("charges the correct total and saves the order", async () => {
    const order = await service.checkout("u1", [{ price: 100, qty: 2 }, { price: 50, qty: 1 }]);
    assert.equal(payments.charge.mock.callCount(), 1);
    assert.deepEqual(payments.charge.mock.calls[0].arguments, ["u1", 250]);
    assert.deepEqual(order, { id: "ord_1", userId: "u1", total: 250, chargeId: "ch_1", createdAt: "2025-01-01T00:00:00.000Z" });
  });

  it("does not save when payment is declined", async () => {
    payments.charge.mock.mockImplementation(async () => ({ ok: false }));
    await assert.rejects(service.checkout("u1", [{ price: 10, qty: 1 }]), /Payment declined/);
    assert.equal(repo.save.mock.callCount(), 0);
  });

  it("rejects an empty cart without calling payments", async () => {
    await assert.rejects(() => service.checkout("u1", []), { message: "Cart is empty" });
    assert.equal(payments.charge.mock.callCount(), 0);
  });
});

// ─── 4. MOCKING TIMERS ───────────────────────────────────────

describe("timers", () => {
  it("runs a debounced callback only after the delay", (t) => {
    t.mock.timers.enable({ apis: ["setTimeout"] });
    const cb = t.mock.fn();
    setTimeout(cb, 1000);
    t.mock.timers.tick(999);
    assert.equal(cb.mock.callCount(), 0);
    t.mock.timers.tick(1);
    assert.equal(cb.mock.callCount(), 1);
  });
});

// ─── 5. INTEGRATION TEST — REAL HTTP SERVER ──────────────────

describe("POST /checkout (integration)", () => {
  let server;
  let baseUrl;
  before(async () => {
    const service = new OrderService({
      repo: { save: async (o) => ({ id: "ord_42", ...o }) },
      payments: { charge: async (_u, total) => ({ ok: total < 10_000, id: "ch_9" }) },
    });
    server = createApp(service);
    await new Promise((r) => server.listen(0, r)); // port 0 = random free port
    baseUrl = `http://127.0.0.1:${server.address().port}`;
  });
  after(() => new Promise((r) => server.close(r)));

  const post = (body) =>
    fetch(`${baseUrl}/checkout`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });

  it("returns 201 with the created order", async () => {
    const res = await post({ userId: "u7", items: [{ price: 499, qty: 2 }] });
    assert.equal(res.status, 201);
    const body = await res.json();
    assert.equal(body.id, "ord_42");
    assert.equal(body.total, 998);
  });

  it("returns 400 when payment is declined", async () => {
    const res = await post({ userId: "u7", items: [{ price: 20_000, qty: 1 }] });
    assert.equal(res.status, 400);
    assert.deepEqual(await res.json(), { error: "Payment declined" });
  });

  it("returns 404 for unknown routes", async () => {
    const res = await fetch(`${baseUrl}/nope`);
    assert.equal(res.status, 404);
  });
});

// ─── 6. RUNNER CHEAT SHEET (reference) ───────────────────────

/*
   node --test                               run all *.test.js files
   node --test --watch                       re-run on change
   node --test --test-name-pattern="checkout"
   node --test --experimental-test-coverage  coverage report
   it.only / describe.skip / it.todo         focus / skip / placeholders

   Vitest equivalent:  import { describe, it, expect, vi } from "vitest";
   expect(applyDiscount(200, "SAVE10")).toBe(180);  vi.fn(), vi.useFakeTimers()

   Express + supertest:
   await request(app).post("/checkout").send({...}).expect(201);
*/
