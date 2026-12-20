/*
 * ============================================================
 *  CH 10 - Design Patterns in JavaScript
 * ============================================================
 *
 *  THEORY:
 *  -------
 *  Design patterns are proven, named solutions to recurring design
 *  problems. JS's first-class functions and closures make many classic
 *  (GoF) patterns much lighter than in Java/C#.
 *
 *  ┌────────────────┬──────────────┬──────────────────────────────────────┐
 *  │ Pattern        │ Category     │ Where you meet it                    │
 *  ├────────────────┼──────────────┼──────────────────────────────────────┤
 *  │ Module         │ structural   │ ES modules, IIFE closures            │
 *  │ Singleton      │ creational   │ DB pool, logger, config              │
 *  │ Factory        │ creational   │ createLogger(), React.createElement  │
 *  │ Builder        │ creational   │ query builders (Knex), test fixtures │
 *  │ Observer       │ behavioural  │ EventEmitter, DOM events, RxJS       │
 *  │ Pub/Sub        │ behavioural  │ message brokers, Redis channels      │
 *  │ Strategy       │ behavioural  │ payment providers, auth strategies   │
 *  │ Decorator      │ structural   │ withLogging(fn), HOCs, TS decorators │
 *  │ Middleware     │ behavioural  │ Express, Koa, Redux                  │
 *  │ Adapter        │ structural   │ wrap 3rd-party SDKs behind your API  │
 *  │ Dependency Inj.│ architectural│ NestJS, testable services            │
 *  │ Repository     │ architectural│ data-access layer over a DB          │
 *  └────────────────┴──────────────┴──────────────────────────────────────┘
 *
 *  KEY POINTS:
 *  -----------
 *  - Patterns are vocabulary, not goals — use them when they REMOVE
 *    complexity, not to look clever.
 *  - Prefer composition over inheritance.
 *  - Singletons are global state in disguise: they make testing harder —
 *    combine them with dependency injection.
 * ============================================================
 */

// ─── 1. MODULE PATTERN (IIFE + closure) ──────────────────────

const CounterModule = (() => {
  let count = 0; // private
  return {
    increment: () => ++count,
    get value() {
      return count;
    },
  };
})();
CounterModule.increment();
console.log(CounterModule.value, CounterModule.count); // Output: 1 undefined

// ─── 2. SINGLETON ────────────────────────────────────────────

class Database {
  static #instance;
  constructor(url) {
    if (Database.#instance) return Database.#instance;
    this.url = url;
    Database.#instance = this;
  }
}
const db1 = new Database("postgres://a");
const db2 = new Database("postgres://b");
console.log(db1 === db2, db2.url); // Output: true postgres://a
// (In Node, `module.exports = new Database()` is already a singleton via the module cache.)

// ─── 3. FACTORY ──────────────────────────────────────────────

function createNotifier(channel) {
  const notifiers = {
    email: (to, msg) => `📧 email to ${to}: ${msg}`,
    sms: (to, msg) => `📱 sms to ${to}: ${msg.slice(0, 20)}`,
    slack: (to, msg) => `💬 #${to}: ${msg}`,
  };
  const send = notifiers[channel];
  if (!send) throw new Error(`Unknown channel ${channel}`);
  return { channel, send };
}
console.log(createNotifier("slack").send("deploys", "v2 is live")); // Output: 💬 #deploys: v2 is live

// ─── 4. BUILDER ──────────────────────────────────────────────

class QueryBuilder {
  #table; #wheres = []; #limit; #order;
  from(table) { this.#table = table; return this; }
  where(cond) { this.#wheres.push(cond); return this; }
  orderBy(col, dir = "ASC") { this.#order = `${col} ${dir}`; return this; }
  limit(n) { this.#limit = n; return this; }
  build() {
    let sql = `SELECT * FROM ${this.#table}`;
    if (this.#wheres.length) sql += ` WHERE ${this.#wheres.join(" AND ")}`;
    if (this.#order) sql += ` ORDER BY ${this.#order}`;
    if (this.#limit) sql += ` LIMIT ${this.#limit}`;
    return sql;
  }
}
console.log(new QueryBuilder().from("users").where("active = true").where("age > 18").orderBy("created_at", "DESC").limit(10).build());
// Output: SELECT * FROM users WHERE active = true AND age > 18 ORDER BY created_at DESC LIMIT 10

// ─── 5. OBSERVER (EventEmitter from scratch) ─────────────────

class Emitter {
  #listeners = new Map();
  on(event, fn) {
    if (!this.#listeners.has(event)) this.#listeners.set(event, new Set());
    this.#listeners.get(event).add(fn);
    return () => this.off(event, fn); // return an unsubscribe function
  }
  once(event, fn) {
    const wrapper = (...args) => {
      this.off(event, wrapper);
      fn(...args);
    };
    return this.on(event, wrapper);
  }
  off(event, fn) {
    this.#listeners.get(event)?.delete(fn);
  }
  emit(event, ...args) {
    for (const fn of [...(this.#listeners.get(event) ?? [])]) fn(...args);
    return this.#listeners.get(event)?.size > 0;
  }
}
const shop = new Emitter();
const unsubscribe = shop.on("order", (o) => console.log("analytics saw order", o.id));
shop.once("order", (o) => console.log("first order bonus for", o.id));
shop.emit("order", { id: 1 }); // Output: analytics saw order 1 / first order bonus for 1
shop.emit("order", { id: 2 }); // Output: analytics saw order 2
unsubscribe();
console.log(shop.emit("order", { id: 3 })); // Output: false (no listeners left)

// ─── 6. PUB/SUB (decoupled via a broker) ─────────────────────

const broker = {
  topics: {},
  subscribe(topic, fn) {
    (this.topics[topic] ??= []).push(fn);
  },
  publish(topic, data) {
    (this.topics[topic] ?? []).forEach((fn) => fn(data));
  },
};
broker.subscribe("user.created", (u) => console.log("send welcome email to", u.email));
broker.subscribe("user.created", (u) => console.log("create billing account for", u.email));
broker.publish("user.created", { email: "z@x.com" });
// Output: send welcome email to z@x.com / create billing account for z@x.com

// ─── 7. STRATEGY ─────────────────────────────────────────────

const shippingStrategies = {
  standard: (kg) => 40 + kg * 10,
  express: (kg) => 100 + kg * 20,
  free: () => 0,
};
const shippingCost = (kg, strategy = "standard") => shippingStrategies[strategy](kg);
console.log(shippingCost(2), shippingCost(2, "express"), shippingCost(2, "free")); // Output: 60 140 0

// ─── 8. DECORATOR (function wrapping) ────────────────────────

const withRetry = (fn, times = 2) => async (...args) => {
  for (let i = 0; ; i++) {
    try {
      return await fn(...args);
    } catch (e) {
      if (i >= times) throw e;
    }
  }
};
const withLogging = (fn, label = fn.name || "fn") => async (...args) => {
  const result = await fn(...args);
  console.log(`${label}(${args}) →`, result);
  return result;
};
let attempts = 0;
async function fetchPrice(sku) {
  if (++attempts < 2) throw new Error("flaky");
  return 499;
}
const robustFetch = withLogging(withRetry(fetchPrice), "fetchPrice"); // wrappers are anonymous → pass a label

// ─── 9. MIDDLEWARE CHAIN (Express-style) ─────────────────────

function createApp() {
  const stack = [];
  return {
    use(fn) {
      stack.push(fn);
    },
    handle(req) {
      const res = { body: null, headers: {} };
      let i = 0;
      const next = (err) => {
        const layer = stack[i++];
        if (!layer) return;
        if (err) return layer.length === 4 ? layer(err, req, res, next) : next(err); // skip to error handler
        if (layer.length < 4) {
          try {
            layer(req, res, next);
          } catch (e) {
            next(e);
          }
        } else next();
      };
      next();
      return res;
    },
  };
}
const app = createApp();
app.use((req, res, next) => { res.headers["x-request-id"] = "abc"; next(); });
app.use((req, res, next) => { if (!req.user) throw new Error("Unauthorized"); next(); });
app.use((req, res) => { res.body = `Hello ${req.user}`; });
app.use((err, req, res, next) => { res.body = `Error: ${err.message}`; });
console.log(app.handle({ user: "dev" }).body); // Output: Hello dev
console.log(app.handle({}).body);              // Output: Error: Unauthorized

// ─── 10. ADAPTER ─────────────────────────────────────────────

// Third-party SDK with an awkward API...
const legacyPaymentSdk = { makeCharge: (amountPaise, cur) => ({ ok: true, ref: `TX-${amountPaise}-${cur}` }) };
// ...adapted to the interface our app expects
const paymentAdapter = {
  charge: ({ amount, currency }) => {
    const r = legacyPaymentSdk.makeCharge(Math.round(amount * 100), currency.toUpperCase());
    return { success: r.ok, transactionId: r.ref };
  },
};
console.log(paymentAdapter.charge({ amount: 12.5, currency: "inr" })); // Output: { success: true, transactionId: 'TX-1250-INR' }

// ─── 11. DEPENDENCY INJECTION + REPOSITORY ───────────────────

class InMemoryUserRepo {
  #users = new Map();
  async save(user) { this.#users.set(user.id, user); return user; }
  async findById(id) { return this.#users.get(id) ?? null; }
}
class UserService {
  constructor({ userRepo, notifier }) { // dependencies are INJECTED, not imported
    this.userRepo = userRepo;
    this.notifier = notifier;
  }
  async register(id, email) {
    const user = await this.userRepo.save({ id, email });
    this.notifier.send(email, "Welcome!");
    return user;
  }
}
const sent = [];
const service = new UserService({
  userRepo: new InMemoryUserRepo(),                    // swap for PostgresUserRepo in prod
  notifier: { send: (to, msg) => sent.push(`${to}:${msg}`) }, // fake in tests
});

(async () => {
  await robustFetch("SKU-1"); // Output: fetchPrice(SKU-1) → 499 (succeeded on the 2nd attempt)
  await service.register(1, "new@x.com");
  console.log(await service.userRepo.findById(1), sent); // Output: { id: 1, email: 'new@x.com' } [ 'new@x.com:Welcome!' ]
})();
