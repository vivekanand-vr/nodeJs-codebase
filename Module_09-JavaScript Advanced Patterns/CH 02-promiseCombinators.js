/*
 * ============================================================
 *  CH 02 - Promise Combinators: all, allSettled, race, any
 * ============================================================
 *
 *  THEORY:
 *  -------
 *  Combinators take an ITERABLE of promises (or values) and return ONE
 *  promise. They differ in WHEN they settle and WHAT they return.
 *
 *  ┌──────────────────┬─────────────────────────┬──────────────────────────┐
 *  │ Combinator       │ Fulfils when            │ Rejects when             │
 *  ├──────────────────┼─────────────────────────┼──────────────────────────┤
 *  │ Promise.all      │ ALL fulfil → [values]   │ FIRST rejection (fast-   │
 *  │                  │ (input order kept)      │ fail, others keep going) │
 *  │ Promise.allSettled│ ALL settle → [{status, │ never                    │
 *  │                  │  value|reason}]         │                          │
 *  │ Promise.race     │ FIRST to SETTLE fulfils │ FIRST to settle rejects  │
 *  │ Promise.any      │ FIRST to FULFIL         │ ALL reject →             │
 *  │                  │                         │ AggregateError           │
 *  └──────────────────┴─────────────────────────┴──────────────────────────┘
 *
 *  REAL-WORLD MAPPING:
 *   all        → load user + orders + settings in parallel (need them all)
 *   allSettled → send 100 notifications; report which failed
 *   race       → timeout wrapper: race(fetch, timeout(5000))
 *   any        → query 3 mirrors/CDNs, use the first that works
 *
 *  KEY POINTS:
 *  -----------
 *  - Promises start running when CREATED, not when passed to all().
 *    Combinators only decide how to WAIT.
 *  - Promise.all([]) fulfils immediately with []; Promise.any([])
 *    rejects with AggregateError; Promise.race([]) stays pending forever.
 *  - Non-promise values are treated as already-fulfilled.
 * ============================================================
 */

const delay = (ms, value, fail = false) =>
  new Promise((resolve, reject) =>
    setTimeout(() => (fail ? reject(new Error(value)) : resolve(value)), ms)
  );

async function main() {
  // ─── 1. Promise.all — PARALLEL, ALL OR NOTHING ─────────────

  const [user, orders, settings] = await Promise.all([
    delay(30, "user"),
    delay(10, "orders"),
    delay(20, "settings"),
  ]);
  console.log("all:", user, orders, settings); // Output: all: user orders settings (input order!)

  // Mixed values
  console.log(await Promise.all([1, Promise.resolve(2), delay(5, 3)])); // Output: [ 1, 2, 3 ]

  // ─── 2. Promise.all — FAST FAIL ────────────────────────────

  try {
    await Promise.all([delay(30, "slow ok"), delay(10, "fast failure", true)]);
  } catch (e) {
    console.log("all rejected:", e.message); // Output: all rejected: fast failure
  }

  // ─── 3. Promise.allSettled — NEVER REJECTS ─────────────────

  const results = await Promise.allSettled([
    delay(10, "email sent"),
    delay(5, "sms failed", true),
    42,
  ]);
  console.log(results.map((r) => r.status)); // Output: [ 'fulfilled', 'rejected', 'fulfilled' ]
  const failures = results.filter((r) => r.status === "rejected").map((r) => r.reason.message);
  console.log("failures:", failures);        // Output: failures: [ 'sms failed' ]

  // ─── 4. Promise.race — FIRST TO SETTLE ─────────────────────

  console.log("race:", await Promise.race([delay(20, "slow"), delay(5, "fast")])); // Output: race: fast
  try {
    await Promise.race([delay(20, "slow"), delay(5, "fast error", true)]);
  } catch (e) {
    console.log("race rejected:", e.message); // Output: race rejected: fast error
  }

  // ─── 5. TIMEOUT WRAPPER WITH race ──────────────────────────

  function withTimeout(promise, ms) {
    let timer;
    const timeout = new Promise((_, reject) => {
      timer = setTimeout(() => reject(new Error(`Timed out after ${ms}ms`)), ms);
    });
    return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
  }
  console.log(await withTimeout(delay(5, "in time"), 50)); // Output: in time
  try {
    await withTimeout(delay(50, "too slow"), 10);
  } catch (e) {
    console.log(e.message); // Output: Timed out after 10ms
  }

  // ─── 6. Promise.any — FIRST SUCCESS ────────────────────────

  const fastestMirror = await Promise.any([
    delay(5, "mirror-1 down", true),
    delay(15, "mirror-2"),
    delay(25, "mirror-3"),
  ]);
  console.log("any:", fastestMirror); // Output: any: mirror-2

  try {
    await Promise.any([delay(5, "a", true), delay(10, "b", true)]);
  } catch (e) {
    console.log(e.constructor.name, e.errors.map((x) => x.message)); // Output: AggregateError [ 'a', 'b' ]
  }

  // ─── 7. EMPTY INPUTS ───────────────────────────────────────

  console.log(await Promise.all([]));        // Output: []
  console.log(await Promise.allSettled([])); // Output: []
  try {
    await Promise.any([]);
  } catch (e) {
    console.log(e.constructor.name);         // Output: AggregateError
  }

  // ─── 8. SEQUENTIAL vs PARALLEL ─────────────────────────────

  let t = Date.now();
  await delay(30, 1);
  await delay(30, 2);
  const sequentialMs = Date.now() - t;

  t = Date.now();
  await Promise.all([delay(30, 1), delay(30, 2)]);
  const parallelMs = Date.now() - t;
  console.log(sequentialMs >= 55, parallelMs < 55); // Output: true true

  // Pitfall: promises already started — `all` doesn't START them
  const p1 = delay(20, "started at creation");
  await delay(25);
  t = Date.now();
  await Promise.all([p1]);
  console.log("already done:", Date.now() - t < 5); // Output: already done: true

  // ─── 9. POLYFILL: Promise.all ──────────────────────────────

  function promiseAll(iterable) {
    return new Promise((resolve, reject) => {
      const items = [...iterable];
      const out = new Array(items.length);
      let remaining = items.length;
      if (remaining === 0) return resolve(out);
      items.forEach((item, i) => {
        Promise.resolve(item).then((v) => {
          out[i] = v;                         // keep input order
          if (--remaining === 0) resolve(out);
        }, reject);                           // first rejection wins
      });
    });
  }
  console.log(await promiseAll([delay(10, "a"), "b", delay(5, "c")])); // Output: [ 'a', 'b', 'c' ]

  // ─── 10. POLYFILL: Promise.allSettled ──────────────────────

  const promiseAllSettled = (iterable) =>
    Promise.all(
      [...iterable].map((p) =>
        Promise.resolve(p).then(
          (value) => ({ status: "fulfilled", value }),
          (reason) => ({ status: "rejected", reason: reason.message ?? reason })
        )
      )
    );
  console.log(await promiseAllSettled([1, Promise.reject(new Error("x"))]));
  // Output: [ { status: 'fulfilled', value: 1 }, { status: 'rejected', reason: 'x' } ]
}

main();
