/*
 * ============================================================
 *  CH 04 - EventEmitter: Node's Observer Pattern
 * ============================================================
 *
 *  THEORY:
 *  -------
 *  EventEmitter (node:events) is the backbone of Node: HTTP servers,
 *  sockets, streams and process all EXTEND it. An emitter keeps a map
 *  of event name → list of listener functions.
 *
 *  API:
 *  ┌──────────────────────────────┬────────────────────────────────────┐
 *  │ on(evt, fn) / addListener    │ subscribe                          │
 *  │ once(evt, fn)                │ subscribe for ONE emission         │
 *  │ prependListener(evt, fn)     │ run before existing listeners      │
 *  │ off(evt, fn) / removeListener│ unsubscribe (same fn reference!)   │
 *  │ removeAllListeners([evt])    │ clear                              │
 *  │ emit(evt, ...args)           │ call listeners SYNCHRONOUSLY,      │
 *  │                              │ returns true if any existed        │
 *  │ listenerCount(evt)           │ how many                           │
 *  │ setMaxListeners(n)           │ leak-warning threshold (default 10)│
 *  │ events.once(em, evt)         │ promise of the next emission       │
 *  │ events.on(em, evt)           │ async iterator of emissions        │
 *  └──────────────────────────────┴────────────────────────────────────┘
 *
 *  KEY POINTS:
 *  -----------
 *  - emit() is SYNCHRONOUS — listeners run immediately, in order.
 *  - The special 'error' event: emitting it with NO listener THROWS
 *    (crashes the process). Always handle 'error' on emitters/streams.
 *  - Arrow-function listeners don't get `this` = emitter.
 *  - Use a typed wrapper (see Module_10 CH 01) for type-safe events.
 * ============================================================
 */

const { EventEmitter, once, on } = require("node:events");

async function main() {
  // ─── 1. BASICS ─────────────────────────────────────────────

  const emitter = new EventEmitter();
  emitter.on("greet", (name) => console.log(`Hello, ${name}!`));
  emitter.on("greet", (name) => console.log(`Welcome aboard, ${name}.`));
  console.log(emitter.emit("greet", "Arjun")); // Output: Hello, Arjun! / Welcome aboard, Arjun. / true
  console.log(emitter.emit("unknown"));        // Output: false

  // ─── 2. emit IS SYNCHRONOUS ────────────────────────────────

  const log = [];
  emitter.on("sync", () => log.push("listener"));
  log.push("before emit");
  emitter.emit("sync");
  log.push("after emit");
  console.log(log.join(" → ")); // Output: before emit → listener → after emit

  // Make a listener async explicitly if needed:
  emitter.on("deferred", () => setImmediate(() => console.log("deferred work done")));

  // ─── 3. once, prepend, off ─────────────────────────────────

  const order = [];
  emitter.once("connect", () => order.push("once"));
  emitter.on("connect", () => order.push("on"));
  emitter.prependListener("connect", () => order.push("prepended"));
  emitter.emit("connect");
  emitter.emit("connect");
  console.log(order); // Output: [ 'prepended', 'once', 'on', 'prepended', 'on' ]

  const handler = () => console.log("never printed");
  emitter.on("tick", handler);
  emitter.off("tick", handler); // must be the SAME function reference
  emitter.emit("tick");
  console.log("tick listeners:", emitter.listenerCount("tick")); // Output: tick listeners: 0

  // ─── 4. EXTENDING EventEmitter ─────────────────────────────

  class OrderService extends EventEmitter {
    #orders = new Map();
    place(order) {
      if (order.total <= 0) {
        this.emit("error", new Error(`Invalid total for ${order.id}`));
        return;
      }
      this.#orders.set(order.id, order);
      this.emit("placed", order); // other parts of the app react without coupling
    }
  }

  const orders = new OrderService();
  orders.on("placed", (o) => console.log(`📧 email receipt for ${o.id}`));
  orders.on("placed", (o) => console.log(`📦 reserve stock for ${o.id}`));
  orders.on("error", (err) => console.log("handled error:", err.message));
  orders.place({ id: "A-1", total: 999 }); // Output: 📧 email receipt for A-1 / 📦 reserve stock for A-1
  orders.place({ id: "A-2", total: 0 });   // Output: handled error: Invalid total for A-2

  // ─── 5. THE 'error' EVENT CRASHES IF UNHANDLED ─────────────

  const fragile = new EventEmitter();
  try {
    fragile.emit("error", new Error("nobody listens"));
  } catch (e) {
    console.log("thrown:", e.message); // Output: thrown: nobody listens
  }

  // ─── 6. this INSIDE LISTENERS ──────────────────────────────

  const em = new EventEmitter();
  em.name = "my-emitter";
  em.on("who", function () {
    console.log("regular fn this.name:", this.name); // Output: regular fn this.name: my-emitter
  });
  em.on("who", () => console.log("arrow this === em:", this === em)); // Output: arrow this === em: false
  em.emit("who");

  // ─── 7. PROMISE & ASYNC-ITERATOR HELPERS ───────────────────

  const db = new EventEmitter();
  setTimeout(() => db.emit("ready", { pool: 10 }), 10);
  const [info] = await once(db, "ready"); // await the next emission
  console.log("db ready with pool", info.pool); // Output: db ready with pool 10

  const ticker = new EventEmitter();
  setTimeout(() => {
    ticker.emit("price", 101);
    ticker.emit("price", 103);
    ticker.emit("price", 99);
  }, 5);
  const prices = [];
  for await (const [price] of on(ticker, "price")) {
    prices.push(price);
    if (prices.length === 3) break; // breaking removes the listener
  }
  console.log(prices, "listeners left:", ticker.listenerCount("price")); // Output: [ 101, 103, 99 ] listeners left: 0

  // ─── 8. MEMORY-LEAK WARNING ────────────────────────────────

  const busy = new EventEmitter();
  busy.setMaxListeners(2);
  process.once("warning", (w) => console.log("warning:", w.name)); // Output: warning: MaxListenersExceededWarning
  for (let i = 0; i < 3; i++) busy.on("data", () => {});
  await new Promise((r) => setImmediate(r));

  // ─── 9. ERROR CAPTURE FROM ASYNC LISTENERS ─────────────────

  const safe = new EventEmitter({ captureRejections: true });
  safe.on("job", async () => {
    throw new Error("async listener failed");
  });
  safe.on("error", (e) => console.log("captured rejection:", e.message)); // Output: captured rejection: async listener failed
  safe.emit("job");
  await new Promise((r) => setTimeout(r, 10));

  // ─── 10. MINI IMPLEMENTATION (interview) ───────────────────

  class MiniEmitter {
    #events = {};
    on(evt, fn) {
      (this.#events[evt] ??= []).push(fn);
      return this;
    }
    off(evt, fn) {
      this.#events[evt] = (this.#events[evt] ?? []).filter((f) => f !== fn && f.original !== fn);
      return this;
    }
    once(evt, fn) {
      const wrapper = (...args) => {
        this.off(evt, wrapper);
        fn.apply(this, args);
      };
      wrapper.original = fn; // so off(evt, fn) can remove a once-listener
      return this.on(evt, wrapper);
    }
    emit(evt, ...args) {
      const list = [...(this.#events[evt] ?? [])]; // copy: listeners may unsubscribe during emit
      if (evt === "error" && list.length === 0) throw args[0];
      list.forEach((fn) => fn.apply(this, args));
      return list.length > 0;
    }
  }
  const mini = new MiniEmitter();
  mini.once("hi", (x) => console.log("mini once", x));
  mini.emit("hi", 1); // Output: mini once 1
  console.log(mini.emit("hi", 2)); // Output: false
  emitter.emit("deferred");        // Output (later): deferred work done
}

main();
