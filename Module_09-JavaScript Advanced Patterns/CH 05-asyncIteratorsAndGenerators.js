/*
 * ============================================================
 *  CH 05 - Async Iterators, Async Generators & for await...of
 * ============================================================
 *
 *  THEORY:
 *  -------
 *  Sync iterators produce values with next() → { value, done }.
 *  ASYNC iterators produce PROMISES of those results:
 *     next() → Promise<{ value, done }>
 *  An object is ASYNC ITERABLE if it has [Symbol.asyncIterator]().
 *
 *  ┌────────────────────────┬─────────────────────────────────────────┐
 *  │ async function*        │ async generator: can `await` AND `yield`│
 *  │ for await (x of src)   │ consumes async (and sync) iterables     │
 *  │ Symbol.asyncIterator   │ the protocol hook                       │
 *  │ Array.fromAsync(src)   │ collect into an array (ES2024)          │
 *  └────────────────────────┴─────────────────────────────────────────┘
 *
 *  WHERE YOU SEE THEM:
 *   - Node streams: `for await (const chunk of readable)`
 *   - Paginated APIs: yield page after page, fetched on demand
 *   - events.on(emitter, "data") → async iterator of events
 *   - readline: `for await (const line of rl)`
 *   - fetch: response.body is a ReadableStream (async iterable in Node)
 *
 *  KEY POINTS:
 *  -----------
 *  - Async generators are PULL-based: the next item isn't produced until
 *    the consumer asks → built-in backpressure.
 *  - `break` inside for await calls the generator's return() → its
 *    `finally` block runs (perfect for cleanup).
 *  - for await processes items SEQUENTIALLY.
 * ============================================================
 */

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function main() {
  // ─── 1. A BASIC ASYNC GENERATOR ────────────────────────────

  async function* countdown(from) {
    for (let i = from; i > 0; i--) {
      await sleep(5);
      yield i;
    }
  }
  for await (const n of countdown(3)) console.log("tick", n);
  // Output: tick 3 / tick 2 / tick 1

  // ─── 2. THE PROTOCOL BY HAND ───────────────────────────────

  const gen = countdown(2);
  console.log(await gen.next()); // Output: { value: 2, done: false }
  console.log(await gen.next()); // Output: { value: 1, done: false }
  console.log(await gen.next()); // Output: { value: undefined, done: true }

  // ─── 3. CUSTOM ASYNC ITERABLE (no generator) ───────────────

  const ticker = {
    [Symbol.asyncIterator]() {
      let i = 0;
      return {
        async next() {
          await sleep(5);
          return i < 3 ? { value: `msg-${i++}`, done: false } : { value: undefined, done: true };
        },
      };
    },
  };
  console.log(await Array.fromAsync(ticker)); // Output: [ 'msg-0', 'msg-1', 'msg-2' ]

  // ─── 4. PAGINATED API → FLAT STREAM OF ITEMS ───────────────

  const DB = Array.from({ length: 7 }, (_, i) => ({ id: i + 1 }));
  async function fetchPage(cursor, size = 3) {
    await sleep(5);
    const items = DB.slice(cursor, cursor + size);
    const next = cursor + size < DB.length ? cursor + size : null;
    return { items, next };
  }
  async function* allItems() {
    let cursor = 0;
    let pages = 0;
    while (cursor !== null) {
      const { items, next } = await fetchPage(cursor);
      pages++;
      yield* items;               // delegate: yield each item
      cursor = next;
    }
    console.log("pages fetched:", pages);
  }
  const ids = [];
  for await (const item of allItems()) ids.push(item.id);
  console.log(ids); // Output: pages fetched: 3 / [ 1, 2, 3, 4, 5, 6, 7 ]

  // ─── 5. LAZINESS: STOP EARLY → FEWER REQUESTS + CLEANUP ────

  async function* withCleanup() {
    try {
      for (let i = 1; ; i++) {
        await sleep(2);
        yield i;
      }
    } finally {
      console.log("generator cleanup ran"); // close DB cursor / file handle here
    }
  }
  for await (const n of withCleanup()) {
    if (n === 3) break; // triggers return() → finally
  }
  // Output: generator cleanup ran

  // ─── 6. TRANSFORM PIPELINES ────────────────────────────────

  async function* map(source, fn) {
    for await (const x of source) yield fn(x);
  }
  async function* filter(source, pred) {
    for await (const x of source) if (pred(x)) yield x;
  }
  async function* take(source, n) {
    if (n <= 0) return;
    for await (const x of source) {
      yield x;
      if (--n <= 0) return;
    }
  }
  async function* numbers() {
    for (let i = 1; ; i++) yield i;
  }
  const pipeline = take(filter(map(numbers(), (n) => n * 3), (n) => n % 2 === 0), 4);
  console.log(await Array.fromAsync(pipeline)); // Output: [ 6, 12, 18, 24 ]

  // ─── 7. ERROR HANDLING ─────────────────────────────────────

  async function* unreliable() {
    yield "ok-1";
    throw new Error("stream broke");
  }
  try {
    for await (const v of unreliable()) console.log(v); // Output: ok-1
  } catch (e) {
    console.log("caught:", e.message); // Output: caught: stream broke
  }

  // ─── 8. for await OVER AN ARRAY OF PROMISES ────────────────

  const promises = [sleep(15).then(() => "slow"), sleep(5).then(() => "fast")];
  const seen = [];
  for await (const v of promises) seen.push(v); // awaits in ARRAY order, not completion order
  console.log(seen); // Output: [ 'slow', 'fast' ]

  // ─── 9. EVENTS AS AN ASYNC ITERATOR (Node) ─────────────────

  const { EventEmitter, on } = require("node:events");
  const emitter = new EventEmitter();
  const ac = new AbortController();
  setTimeout(() => {
    emitter.emit("order", { id: 1 });
    emitter.emit("order", { id: 2 });
    setTimeout(() => ac.abort(), 5);
  }, 5);
  const received = [];
  try {
    for await (const [order] of on(emitter, "order", { signal: ac.signal })) received.push(order.id);
  } catch (e) {
    console.log("listener stopped:", e.name, received); // Output: listener stopped: AbortError [ 1, 2 ]
  }

  // ─── 10. STREAMS ARE ASYNC ITERABLE (Node) ─────────────────

  const { Readable } = require("node:stream");
  const stream = Readable.from(["chunk-a", "chunk-b"]);
  for await (const chunk of stream) console.log("stream:", chunk);
  // Output: stream: chunk-a / stream: chunk-b
}

main();
