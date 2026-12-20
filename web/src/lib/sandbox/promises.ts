/**
 * Browsers can't read a promise's state synchronously, but Node's `console.log(p)` prints
 * `Promise { 42 }` / `Promise { <pending> }`. We record states as promises settle, without
 * changing timing:
 *
 *  - `Promise` is replaced by a constructor that returns *native* promises (so `await` keeps its
 *    fast path and microtask order matches Node), wrapping resolve/reject to record the state.
 *  - `Promise.prototype.then` wraps both callbacks to record the derived promise's state. A
 *    `then` call marks its source handled whether or not it has a rejection callback, and the
 *    wrappers add no jobs, so ordering and unhandled-rejection reporting are unchanged.
 *    `catch`/`finally` go through `then`.
 *  - `Promise.resolve` / `Promise.reject` record what they know up front.
 *
 * Not knowable: results of `async` functions and of `Promise.all` & co. — they print as
 * `<pending>`.
 *
 * Only install this in a disposable realm (a fresh worker per run).
 */
import type { PromiseState } from "./format.ts";

export interface PromiseTracker {
  stateOf(p: Promise<unknown>): PromiseState | undefined;
}

interface Rec {
  s: PromiseState;
}

const isThenable = (v: unknown): v is PromiseLike<unknown> =>
  v !== null &&
  (typeof v === "object" || typeof v === "function") &&
  typeof (v as { then?: unknown }).then === "function";

export function installPromiseTracking(scope: typeof globalThis = globalThis): PromiseTracker {
  const Native = scope.Promise;
  const nativeThen = Native.prototype.then;
  const nativeResolve = Native.resolve;
  const nativeReject = Native.reject;
  const states = new WeakMap<object, Rec>();
  const pending = (): Rec => ({ s: { state: "pending" } });

  /** Record that `rec` takes on `value` — following it if it is a native promise. */
  const settle = (rec: Rec, value: unknown) => {
    if (!isThenable(value)) {
      rec.s = { state: "fulfilled", value };
      return;
    }
    if (!(value instanceof Native)) return; // foreign thenable: stays pending
    const known = states.get(value);
    if (known && known.s.state !== "pending") {
      rec.s = known.s;
      return;
    }
    // Adopting a promise attaches a reaction to it anyway, so observing it here changes nothing.
    nativeThen.call(
      value,
      (v) => {
        rec.s = { state: "fulfilled", value: v };
      },
      (r) => {
        rec.s = { state: "rejected", reason: r };
      },
    );
  };

  type Executor = (res: (v?: unknown) => void, rej: (r?: unknown) => void) => void;
  function TrackedPromise(executor: Executor) {
    if (!new.target) throw new TypeError("Promise constructor cannot be invoked without 'new'");
    if (typeof executor !== "function") throw new TypeError(`Promise resolver ${String(executor)} is not a function`);
    const rec = pending();
    let done = false;
    const wrapped: Executor = (resolve, reject) => {
      const res = (v?: unknown) => {
        if (!done) {
          done = true;
          settle(rec, v);
        }
        resolve(v);
      };
      const rej = (r?: unknown) => {
        if (!done) {
          done = true;
          rec.s = { state: "rejected", reason: r };
        }
        reject(r);
      };
      try {
        executor(res, rej);
      } catch (err) {
        rej(err);
      }
    };
    // `new Promise` → a plain native promise; `class X extends Promise` → an X instance.
    const p = Reflect.construct(Native, [wrapped], new.target === TrackedPromise ? Native : new.target) as object;
    states.set(p, rec);
    return p;
  }
  TrackedPromise.prototype = Native.prototype;
  Object.defineProperty(TrackedPromise, "name", { value: "Promise" });
  Object.defineProperty(TrackedPromise, "length", { value: 1 });
  for (const key of Reflect.ownKeys(Native)) {
    if (key === "prototype" || key === "name" || key === "length") continue;
    const desc = Object.getOwnPropertyDescriptor(Native, key)!;
    if (typeof desc.value === "function") {
      const fn = desc.value as (...a: unknown[]) => unknown;
      desc.value = {
        [fn.name](this: unknown, ...args: unknown[]) {
          return fn.apply(this === TrackedPromise ? Native : this, args);
        },
      }[fn.name];
    }
    Object.defineProperty(TrackedPromise, key, desc);
  }
  Object.defineProperty(TrackedPromise, "resolve", {
    configurable: true,
    writable: true,
    value: function resolve(this: unknown, value?: unknown) {
      const p = nativeResolve.call(this === TrackedPromise ? Native : (this as PromiseConstructor), value);
      if (p !== value && !states.has(p)) {
        const rec = pending();
        settle(rec, value);
        states.set(p, rec);
      }
      return p;
    },
  });
  Object.defineProperty(TrackedPromise, "reject", {
    configurable: true,
    writable: true,
    value: function reject(this: unknown, reason?: unknown) {
      const p = nativeReject.call(this === TrackedPromise ? Native : (this as PromiseConstructor), reason);
      states.set(p, { s: { state: "rejected", reason } });
      return p;
    },
  });

  Native.prototype.then = function then(this: Promise<unknown>, onFulfilled?: unknown, onRejected?: unknown) {
    const rec = pending();
    const run = (handler: unknown, arg: unknown, rejected: boolean) => {
      if (typeof handler !== "function") {
        if (rejected) {
          rec.s = { state: "rejected", reason: arg };
          throw arg;
        }
        rec.s = { state: "fulfilled", value: arg };
        return arg;
      }
      try {
        const r = handler(arg);
        settle(rec, r);
        return r;
      } catch (err) {
        rec.s = { state: "rejected", reason: err };
        throw err;
      }
    };
    const derived = nativeThen.call(
      this,
      (v) => run(onFulfilled, v, false),
      (e) => run(onRejected, e, true),
    ) as Promise<unknown>;
    states.set(derived, rec);
    return derived;
  } as typeof nativeThen;

  scope.Promise = TrackedPromise as unknown as PromiseConstructor;
  return { stateOf: (p) => states.get(p)?.s };
}
