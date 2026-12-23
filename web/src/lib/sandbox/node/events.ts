/** The parts of `node:events` the lessons use. */
type Listener = ((...args: unknown[]) => unknown) & { listener?: Listener };

export class EventEmitter {
  static defaultMaxListeners = 10;
  static EventEmitter = EventEmitter;
  static once: typeof once;
  /** where process warnings go; the runtime sets it */
  static warn = (warning: Error) => console.warn(`(node) ${warning.name}: ${warning.message}`);
  private _capture: boolean;
  private _events = new Map<string | symbol, Listener[]>();
  private _max: number | undefined;
  private _warned = new Set<string | symbol>();

  constructor(options: { captureRejections?: boolean } = {}) {
    this._capture = !!options?.captureRejections;
  }

  on(event: string | symbol, fn: Listener) {
    return this._add(event, fn, false);
  }
  addListener(event: string | symbol, fn: Listener) {
    return this._add(event, fn, false);
  }
  prependListener(event: string | symbol, fn: Listener) {
    return this._add(event, fn, true);
  }
  private _add(event: string | symbol, fn: Listener, first: boolean) {
    if (typeof fn !== "function") {
      const err = new TypeError(`The "listener" argument must be of type function. Received ${fn === null ? "null" : typeof fn}`); // prettier-ignore
      throw Object.assign(err, { code: "ERR_INVALID_ARG_TYPE" });
    }
    if (this._events.has("newListener")) this.emit("newListener", event, fn.listener ?? fn);
    const list = this._events.get(event) ?? [];
    this._events.set(event, first ? [fn, ...list] : [...list, fn]);
    const max = this.getMaxListeners();
    if (max > 0 && list.length + 1 > max && !this._warned.has(event)) {
      this._warned.add(event);
      const warning = new Error(`Possible EventEmitter memory leak detected. ${list.length + 1} ${String(event)} listeners added`); // prettier-ignore
      warning.name = "MaxListenersExceededWarning";
      EventEmitter.warn(warning);
    }
    return this;
  }
  private _wrapOnce(event: string | symbol, fn: Listener): Listener {
    const wrapper: Listener = (...args: unknown[]) => {
      this.removeListener(event, wrapper);
      return fn.apply(this, args);
    };
    wrapper.listener = fn;
    return wrapper;
  }
  once(event: string | symbol, fn: Listener) {
    return this.on(event, this._wrapOnce(event, fn));
  }
  prependOnceListener(event: string | symbol, fn: Listener) {
    return this.prependListener(event, this._wrapOnce(event, fn));
  }
  removeListener(event: string | symbol, fn: Listener) {
    const list = this._events.get(event);
    if (!list) return this;
    let i = list.length - 1;
    while (i >= 0 && list[i] !== fn && list[i].listener !== fn) i--;
    if (i >= 0) {
      const next = list.filter((_, j) => j !== i);
      if (next.length) this._events.set(event, next);
      else this._events.delete(event);
    }
    return this;
  }
  off(event: string | symbol, fn: Listener) {
    return this.removeListener(event, fn);
  }
  removeAllListeners(event?: string | symbol) {
    if (event === undefined) this._events.clear();
    else this._events.delete(event);
    return this;
  }
  emit(event: string | symbol, ...args: unknown[]): boolean {
    const list = this._events.get(event);
    if (!list) {
      if (event !== "error") return false;
      const err = args[0];
      if (err instanceof Error) throw err;
      throw Object.assign(new Error(`Unhandled error. (${String(err)})`), { code: "ERR_UNHANDLED_ERROR" });
    }
    for (const fn of list) {
      const result = fn.apply(this, args) as PromiseLike<unknown> | undefined;
      // without captureRejections a rejecting async listener is an unhandled rejection, as in Node
      if (this._capture && typeof result?.then === "function") result.then(undefined, (e) => this.emit("error", e));
    }
    return true;
  }
  listeners(event: string | symbol) {
    return (this._events.get(event) ?? []).map((f) => f.listener ?? f);
  }
  rawListeners(event: string | symbol) {
    return [...(this._events.get(event) ?? [])];
  }
  listenerCount(event: string | symbol) {
    return this._events.get(event)?.length ?? 0;
  }
  eventNames() {
    return [...this._events.keys()];
  }
  setMaxListeners(n: number) {
    this._max = n;
    return this;
  }
  getMaxListeners() {
    return this._max ?? EventEmitter.defaultMaxListeners;
  }
}

/** `await once(emitter, name)` resolves with the emit arguments; an "error" event rejects. */
export function once(emitter: EventEmitter, event: string, options: { signal?: AbortSignal } = {}) {
  return new Promise<unknown[]>((resolve, reject) => {
    const abort = () =>
      Object.assign(new Error("The operation was aborted"), { name: "AbortError", code: "ABORT_ERR" });
    if (options.signal?.aborted) return reject(abort());
    const done = (...args: unknown[]) => {
      if (event !== "error") emitter.removeListener("error", fail);
      resolve(args);
    };
    const fail = (err: unknown) => {
      emitter.removeListener(event, done);
      reject(err);
    };
    emitter.once(event, done);
    if (event !== "error") emitter.once("error", fail);
    options.signal?.addEventListener("abort", () => {
      emitter.removeListener(event, done);
      reject(abort());
    });
  });
}
EventEmitter.once = once;

/** `for await (const [value] of on(emitter, name))` */
export function on(emitter: EventEmitter, event: string) {
  const queue: unknown[][] = [];
  const waiting: ((r: IteratorResult<unknown[]>) => void)[] = [];
  const listener = (...args: unknown[]) => {
    const next = waiting.shift();
    if (next) next({ value: args, done: false });
    else queue.push(args);
  };
  emitter.on(event, listener);
  return {
    next: () =>
      queue.length
        ? Promise.resolve({ value: queue.shift()!, done: false as const })
        : new Promise<IteratorResult<unknown[]>>((r) => waiting.push(r)),
    return: () => {
      emitter.removeListener(event, listener);
      return Promise.resolve({ value: undefined, done: true as const });
    },
    [Symbol.asyncIterator]() {
      return this;
    },
  };
}
