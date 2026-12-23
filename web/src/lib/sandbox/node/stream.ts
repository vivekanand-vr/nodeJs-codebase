/** A compact `node:stream`: flowing/paused readables, backpressure, transforms and pipeline. */
import { Buffer } from "./buffer.ts";
import { EventEmitter } from "./events.ts";
import type { Loop } from "./loop.ts";

type Done = (error?: Error | null, data?: unknown) => void;
export interface StreamOptions {
  highWaterMark?: number;
  objectMode?: boolean;
  readableObjectMode?: boolean;
  writableObjectMode?: boolean;
  encoding?: string;
  read?: (this: never, size: number) => void;
  write?: (chunk: never, encoding: string, cb: Done) => void;
  final?: (cb: Done) => void;
  transform?: (chunk: never, encoding: string, cb: Done) => void;
  flush?: (cb: Done) => void;
  destroy?: (error: Error | null, cb: Done) => void;
}

export function createStreams(loop: Loop) {
  const sizeOf = (chunk: unknown, objectMode: boolean) =>
    objectMode ? 1 : ((chunk as { length?: number })?.length ?? 1);

  class Stream extends EventEmitter {
    destroyed = false;
    errored: Error | null = null;
    _options: StreamOptions;
    constructor(options: StreamOptions = {}) {
      super();
      this._options = options;
    }
    destroy(error?: Error) {
      if (this.destroyed) return this;
      this.destroyed = true;
      const finish = (err?: Error | null) =>
        loop.nextTick(() => {
          if (err) {
            this.errored = err;
            this.emit("error", err);
          }
          this.emit("close");
        });
      if (this._options.destroy) this._options.destroy.call(this, error ?? null, finish);
      else finish(error);
      return this;
    }
    pipe<T extends EventEmitter & { write(c: unknown): boolean; end(): unknown }>(
      dest: T,
      opts?: { end?: boolean },
    ): T {
      const source = this as unknown as Readable;
      source.on("data", (chunk) => {
        if (dest.write(chunk) === false) {
          source.pause();
          dest.once("drain", () => source.resume());
        }
      });
      if (opts?.end !== false) source.once("end", () => dest.end());
      dest.emit("pipe", source);
      return dest;
    }
  }

  /* ── writable side (shared with Duplex) ──────────────────────────────────── */

  interface WriteState {
    queue: { chunk: unknown; encoding: string; cb?: Done }[];
    length: number;
    hwm: number;
    objectMode: boolean;
    busy: boolean;
    needDrain: boolean;
    ending: boolean;
    finished: boolean;
  }
  const writeState = (o: StreamOptions): WriteState => {
    const objectMode = !!(o.objectMode || o.writableObjectMode);
    return { queue: [], length: 0, hwm: o.highWaterMark ?? (objectMode ? 16 : 65536), objectMode, busy: false, needDrain: false, ending: false, finished: false }; // prettier-ignore
  };

  class Writable extends Stream {
    _w: WriteState;
    constructor(options: StreamOptions = {}) {
      super(options);
      this._w = writeState(options);
    }
    get writableLength() {
      return this._w.length;
    }
    get writableHighWaterMark() {
      return this._w.hwm;
    }
    get writableEnded() {
      return this._w.ending;
    }
    get writableFinished() {
      return this._w.finished;
    }
    get writableNeedDrain() {
      return this._w.needDrain;
    }
    _write(chunk: unknown, encoding: string, cb: Done) {
      if (!this._options.write) throw new Error("The _write() method is not implemented");
      this._options.write.call(this, chunk as never, encoding, cb);
    }
    _final(cb: Done) {
      if (this._options.final) this._options.final.call(this, cb);
      else cb();
    }
    write(chunk: unknown, encoding?: string | Done, cb?: Done): boolean {
      const done = typeof encoding === "function" ? encoding : cb;
      const w = this._w;
      if (w.ending) {
        const err = Object.assign(new Error("write after end"), { code: "ERR_STREAM_WRITE_AFTER_END" });
        loop.nextTick(() => (done?.(err), this.emit("error", err)));
        return false;
      }
      const data = !w.objectMode && typeof chunk === "string" ? Buffer.from(chunk, typeof encoding === "string" ? encoding : "utf8") : chunk; // prettier-ignore
      w.length += sizeOf(data, w.objectMode);
      w.queue.push({ chunk: data, encoding: w.objectMode ? "utf8" : "buffer", cb: done });
      const ok = w.length < w.hwm;
      if (!ok) w.needDrain = true;
      this._next();
      return ok;
    }
    end(chunk?: unknown, encoding?: string | Done, cb?: Done) {
      const done = typeof chunk === "function" ? (chunk as Done) : typeof encoding === "function" ? encoding : cb;
      if (chunk !== undefined && chunk !== null && typeof chunk !== "function") {
        this.write(chunk, typeof encoding === "string" ? encoding : undefined);
      }
      if (done) this.once("finish", () => done());
      this._w.ending = true;
      this._next();
      return this;
    }
    _next() {
      const w = this._w;
      if (w.busy || this.destroyed) return;
      const item = w.queue.shift();
      if (!item) {
        if (w.ending && !w.finished) {
          w.busy = true;
          this._final((err) => {
            if (err) return this.destroy(err);
            loop.nextTick(() => {
              w.finished = true;
              this.emit("prefinish");
              this.emit("finish");
            });
          });
        }
        return;
      }
      w.busy = true;
      let sync = true;
      const next = (err?: Error | null) => {
        const after = () => {
          w.busy = false;
          w.length -= sizeOf(item.chunk, w.objectMode);
          item.cb?.(err);
          if (err) return this.destroy(err);
          if (w.needDrain && w.length === 0 && !w.ending) {
            w.needDrain = false;
            this.emit("drain");
          }
          this._next();
        };
        if (sync) loop.nextTick(after);
        else after();
      };
      try {
        this._write(item.chunk, item.encoding, next);
      } catch (err) {
        this.destroy(err as Error);
      }
      sync = false;
    }
  }

  /* ── readable side ───────────────────────────────────────────────────────── */

  class Readable extends Stream {
    _buffer: unknown[] = [];
    _length = 0;
    _hwm: number;
    _objectMode: boolean;
    _flowing: boolean | null = null;
    _ended = false;
    _endEmitted = false;
    _reading = false;
    _scheduled = false;
    _encoding: string | null;
    constructor(options: StreamOptions = {}) {
      super(options);
      this._objectMode = !!(options.objectMode || options.readableObjectMode);
      this._hwm = options.highWaterMark ?? (this._objectMode ? 16 : 65536);
      this._encoding = options.encoding ?? null;
    }
    static from(source: Iterable<unknown> | AsyncIterable<unknown>, options: StreamOptions = {}) {
      const iterable = typeof source === "string" ? [source] : source;
      const iterator = (
        Symbol.asyncIterator in iterable
          ? (iterable as AsyncIterable<unknown>)[Symbol.asyncIterator]()
          : (iterable as Iterable<unknown>)[Symbol.iterator]()
      ) as Iterator<unknown> | AsyncIterator<unknown>;
      const stream: Readable = new Readable({
        objectMode: true,
        ...options,
        read() {
          Promise.resolve(iterator.next()).then(
            async (r) => stream.push(r.done ? null : await r.value),
            (e) => stream.destroy(e),
          );
        },
      });
      return stream;
    }
    get readableLength() {
      return this._length;
    }
    get readableEnded() {
      return this._endEmitted;
    }
    get readableFlowing() {
      return this._flowing;
    }
    get readableHighWaterMark() {
      return this._hwm;
    }
    _read(size: number) {
      if (this._options.read) this._options.read.call(this as never, size);
      else throw new Error("The _read() method is not implemented");
    }
    setEncoding(encoding: string) {
      this._encoding = encoding;
      return this;
    }
    push(chunk: unknown): boolean {
      this._reading = false;
      if (chunk === null) this._ended = true;
      else {
        const data = !this._objectMode && typeof chunk === "string" ? Buffer.from(chunk) : chunk;
        this._buffer.push(data);
        this._length += sizeOf(data, this._objectMode);
      }
      this._schedule();
      return !this._ended && this._length < this._hwm;
    }
    on(event: string | symbol, fn: (...args: unknown[]) => unknown) {
      super.on(event, fn);
      if (event === "data" && this._flowing !== false) this.resume();
      if (event === "readable") {
        this._flowing = false;
        this._schedule();
      }
      if (event === "end") this._schedule();
      return this;
    }
    addListener(event: string | symbol, fn: (...args: unknown[]) => unknown) {
      return this.on(event, fn);
    }
    pause() {
      this._flowing = false;
      return this;
    }
    resume() {
      this._flowing = true;
      this._schedule();
      return this;
    }
    isPaused() {
      return this._flowing === false;
    }
    private _take() {
      const chunk = this._buffer.shift();
      this._length -= sizeOf(chunk, this._objectMode);
      return this._encoding && chunk instanceof Buffer ? chunk.toString(this._encoding) : chunk;
    }
    read(): unknown {
      if (!this._buffer.length) {
        this._schedule();
        return null;
      }
      if (this._objectMode) {
        const one = this._take();
        this._schedule();
        return one;
      }
      const all = Buffer.concat(this._buffer as Buffer[]);
      this._buffer = [];
      this._length = 0;
      this._schedule();
      return this._encoding ? all.toString(this._encoding) : all;
    }
    _schedule() {
      if (this._scheduled || this.destroyed) return;
      this._scheduled = true;
      loop.nextTick(() => {
        this._scheduled = false;
        this._flow();
      });
    }
    _flow() {
      while (this._flowing && this._buffer.length && !this.destroyed) this.emit("data", this._take());
      if (this.destroyed) return;
      if (this.listenerCount("readable") && (this._buffer.length || (this._ended && !this._endEmitted))) {
        this.emit("readable");
      }
      if (this._ended) {
        if (!this._buffer.length && !this._endEmitted && (this._flowing || this.listenerCount("readable"))) {
          this._endEmitted = true;
          this.emit("end");
        }
        return;
      }
      const wants = this._flowing || this.listenerCount("readable");
      if (
        wants &&
        !this._reading &&
        this._length < this._hwm &&
        (this._options.read || this._read !== Readable.prototype._read)
      ) {
        // prettier-ignore
        this._reading = true;
        this._read(this._hwm);
      }
    }
    [Symbol.asyncIterator]() {
      const chunks: unknown[] = [];
      let wake: (() => void) | null = null;
      let over = false;
      let failure: unknown = null;
      const poke = () => (wake?.(), (wake = null));
      this.on("data", (c) => (chunks.push(c), this.pause(), poke()));
      this.on("end", () => ((over = true), poke()));
      this.on("error", (e) => ((failure = e), poke()));
      const next = async (): Promise<IteratorResult<unknown>> => {
        for (;;) {
          if (chunks.length) return { value: chunks.shift(), done: false };
          if (failure) throw failure;
          if (over) return { value: undefined, done: true };
          this.resume();
          await new Promise<void>((r) => (wake = r));
        }
      };
      return {
        next,
        return: async () => (this.destroy(), { value: undefined, done: true as const }),
        [Symbol.asyncIterator]() {
          return this;
        },
      };
    }
  }

  /* ── duplex and transform ────────────────────────────────────────────────── */

  // eslint-disable-next-line @typescript-eslint/no-unsafe-declaration-merging -- Duplex borrows Writable's members below
  class Duplex extends Readable {
    _w: WriteState;
    constructor(options: StreamOptions = {}) {
      super(options);
      this._w = writeState(options);
    }
  }
  for (const key of [
    "writableLength",
    "writableHighWaterMark",
    "writableEnded",
    "writableFinished",
    "writableNeedDrain",
    "_write",
    "_final",
    "write",
    "end",
    "_next",
  ]) {
    // prettier-ignore
    Object.defineProperty(Duplex.prototype, key, Object.getOwnPropertyDescriptor(Writable.prototype, key)!);
  }
  // eslint-disable-next-line @typescript-eslint/no-unsafe-declaration-merging -- Duplex borrows Writable's members below
  interface Duplex {
    write(chunk: unknown, encoding?: string | Done, cb?: Done): boolean;
    end(chunk?: unknown, encoding?: string | Done, cb?: Done): this;
  }

  class Transform extends Duplex {
    _transform(chunk: unknown, encoding: string, cb: Done) {
      if (!this._options.transform) throw new Error("The _transform() method is not implemented");
      this._options.transform.call(this, chunk as never, encoding, cb);
    }
    _write(chunk: unknown, encoding: string, cb: Done) {
      this._transform(chunk, encoding, (err, data) => {
        if (data !== undefined && data !== null) this.push(data);
        cb(err);
      });
    }
    _final(cb: Done) {
      const finish: Done = (err, data) => {
        if (data !== undefined && data !== null) this.push(data);
        this.push(null);
        cb(err);
      };
      const flush = (this as unknown as { _flush?: (cb: Done) => void })._flush;
      if (flush) flush.call(this, finish);
      else if (this._options.flush) this._options.flush.call(this, finish);
      else finish();
    }
    _read() {}
  }
  class PassThrough extends Transform {
    _transform(chunk: unknown, _encoding: string, cb: Done) {
      cb(null, chunk);
    }
  }

  function pipelineCallback(...args: unknown[]) {
    const callback = args.pop() as (error?: unknown) => void;
    const list = args.flat().map((s) => (s instanceof Stream ? s : Readable.from(s as Iterable<unknown>))) as Stream[];
    let settled = false;
    const finish = (error?: unknown) => {
      if (settled) return;
      settled = true;
      if (error) for (const s of list) s.destroy();
      callback(error);
    };
    for (const s of list) s.on("error", finish);
    for (let i = 0; i < list.length - 1; i++) list[i].pipe(list[i + 1] as unknown as Writable);
    const last = list[list.length - 1];
    last.on(last instanceof Writable || last instanceof Duplex ? "finish" : "end", () => finish());
    // a transform at the end still has to be drained
    if (last instanceof Transform) last.resume();
    return last;
  }
  const promisedPipeline = (...args: unknown[]) =>
    new Promise<void>((resolve, reject) => pipelineCallback(...args, (e: unknown) => (e ? reject(e) : resolve())));

  const stream = Object.assign(Stream, {
    Stream,
    Readable,
    Writable,
    Duplex,
    Transform,
    PassThrough,
    pipeline: pipelineCallback,
    finished: (s: Stream, cb: (e?: unknown) => void) => {
      s.on(s instanceof Writable || s instanceof Duplex ? "finish" : "end", () => cb());
      s.on("error", cb);
    },
    promises: { pipeline: promisedPipeline },
  });
  return stream;
}
