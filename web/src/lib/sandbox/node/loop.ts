/**
 * Node's scheduling on top of a browser-like realm.
 *
 * `process.nextTick` callbacks must run before promise reactions. A microtask cannot jump the
 * queue, so each turn (the program, a timer, an immediate) queues the tick drain *first*.
 * `setImmediate` uses a MessageChannel, which fires before a 0 ms timer.
 */
export interface Timers {
  setTimeout(fn: () => void, ms?: number): unknown;
  /** Keep the run alive until the returned function is called. */
  hold(): () => void;
  stopped(): boolean;
  fail(error: unknown): void;
}

export interface Loop {
  nextTick(fn: (...args: unknown[]) => void, ...args: unknown[]): void;
  setImmediate(fn: (...args: unknown[]) => void, ...args: unknown[]): unknown;
  clearImmediate(handle: unknown): void;
  /** Completion of simulated I/O: a later turn, after the immediates already queued. */
  io(fn: () => void): void;
  /** Keep the run alive until the returned function is called. */
  hold(): () => void;
  /** Call at the start of every turn, before running user code. */
  arm(): void;
}

export function createLoop(timers: Timers): Loop {
  const ticks: (() => void)[] = [];
  let armed = false;

  const guard = (fn: () => void) => {
    if (timers.stopped()) return;
    try {
      fn();
    } catch (error) {
      timers.fail(error);
    }
  };
  const drain = () => {
    armed = false;
    while (ticks.length && !timers.stopped()) guard(ticks.shift()!);
  };
  const arm = () => {
    if (armed) return;
    armed = true;
    queueMicrotask(drain);
  };

  const immediates: { run: () => void; cancelled: boolean }[] = [];
  const channel = new MessageChannel();
  channel.port1.onmessage = () => {
    const item = immediates.shift();
    if (!immediates.length) (channel.port1 as { unref?: () => void }).unref?.();
    if (item && !item.cancelled) item.run();
  };
  (channel.port1 as { unref?: () => void }).unref?.();

  const setImmediateShim = (fn: (...args: unknown[]) => void, ...args: unknown[]) => {
    const release = timers.hold();
    const item = {
      cancelled: false,
      run: () => {
        release();
        arm();
        guard(() => fn(...args));
      },
    };
    immediates.push(item);
    (channel.port1 as { ref?: () => void }).ref?.();
    channel.port2.postMessage(0);
    return Object.assign(item, { release });
  };

  return {
    arm,
    hold: () => timers.hold(),
    nextTick(fn, ...args) {
      ticks.push(() => fn(...args));
      arm();
    },
    setImmediate: setImmediateShim,
    clearImmediate(handle) {
      const item = handle as { cancelled: boolean; release(): void } | undefined;
      if (!item || item.cancelled) return;
      item.cancelled = true;
      item.release();
    },
    io(fn) {
      timers.setTimeout(() => {
        arm();
        fn();
      }, 0);
    },
  };
}
