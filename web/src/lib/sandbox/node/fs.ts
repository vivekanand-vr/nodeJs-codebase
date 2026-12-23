/** `node:fs` over an in-memory tree that lives as long as one run. */
import { Buffer } from "./buffer.ts";
import type { Loop } from "./loop.ts";
import { createStreams } from "./stream.ts";

/** A file keeps the chunks appended to it and joins them when read, so many small writes stay cheap. */
class Entry {
  private parts: Buffer[] | null; // null = directory
  size: number;
  mtime = new Date();
  constructor(data: Buffer | null) {
    this.parts = data && [data];
    this.size = data?.length ?? 0;
  }
  get data(): Buffer | null {
    if (this.parts && this.parts.length > 1) this.parts = [Buffer.concat(this.parts)];
    return this.parts && (this.parts[0] ?? Buffer.alloc(0));
  }
  get isDirectory() {
    return !this.parts;
  }
  append(bytes: Buffer) {
    this.parts!.push(bytes);
    this.size += bytes.length;
    this.mtime = new Date();
  }
}

const CODES: Record<string, string> = {
  ENOENT: "no such file or directory",
  EEXIST: "file already exists",
  EISDIR: "illegal operation on a directory",
  ENOTDIR: "not a directory",
  ENOTEMPTY: "directory not empty",
};
const fsError = (code: string, syscall: string, path: string) =>
  Object.assign(new Error(`${code}: ${CODES[code]}, ${syscall} '${path}'`), { errno: -2, code, syscall, path });

type Options = string | { encoding?: string | null; recursive?: boolean; withFileTypes?: boolean; flag?: string; force?: boolean } | null | undefined; // prettier-ignore
const encodingOf = (o: Options) => (typeof o === "string" ? o : (o?.encoding ?? null));
const flagOf = (o: Options) => (typeof o === "object" ? o?.flag : undefined);

export function createFs(
  loop: Loop,
  resolve: (p: string) => string,
  streams: ReturnType<typeof createStreams>,
  cwd: string,
) {
  const tree = new Map<string, Entry>();
  const mkdirEntry = (p: string) => tree.set(p, new Entry(null));
  for (const dir of ["/", "/tmp", "/home", "/home/user", cwd]) mkdirEntry(dir);

  const parent = (p: string) => p.slice(0, p.lastIndexOf("/")) || "/";
  const get = (path: string, syscall: string) => {
    const entry = tree.get(resolve(String(path)));
    if (!entry) throw fsError("ENOENT", syscall, String(path));
    return entry;
  };
  const children = (p: string) => [...tree.keys()].filter((k) => k !== p && parent(k) === p);

  function writeFileSync(path: string, data: unknown, options?: Options) {
    const p = resolve(String(path));
    const bytes = data instanceof Uint8Array ? Buffer.from(data) : Buffer.from(String(data), encodingOf(options) ?? "utf8"); // prettier-ignore
    const dir = tree.get(parent(p));
    if (!dir) throw fsError("ENOENT", "open", String(path));
    if (!dir.isDirectory) throw fsError("ENOTDIR", "open", String(path));
    const old = tree.get(p);
    if (old?.isDirectory) throw fsError("EISDIR", "open", String(path));
    const flag = flagOf(options);
    if (old && flag?.includes("x")) throw fsError("EEXIST", "open", String(path));
    if (old && flag?.startsWith("a")) old.append(bytes);
    else tree.set(p, new Entry(bytes));
  }
  const appendFileSync = (path: string, data: unknown, options?: Options) =>
    writeFileSync(path, data, { encoding: encodingOf(options), flag: "a" });

  function readFileSync(path: string, options?: Options) {
    const entry = get(path, "open");
    if (!entry.data) throw fsError("EISDIR", "read", String(path));
    const enc = encodingOf(options);
    return enc ? entry.data.toString(enc) : Buffer.from(Uint8Array.from(entry.data));
  }
  function mkdirSync(path: string, options?: Options) {
    const p = resolve(String(path));
    const recursive = typeof options === "object" && options?.recursive;
    if (tree.has(p)) {
      if (recursive && tree.get(p)!.isDirectory) return undefined;
      throw fsError("EEXIST", "mkdir", String(path));
    }
    if (!tree.has(parent(p))) {
      if (!recursive) throw fsError("ENOENT", "mkdir", String(path));
      mkdirSync(parent(p), options);
    }
    mkdirEntry(p);
    return recursive ? p : undefined;
  }
  const statsOf = (entry: Entry) => ({
    size: entry.size,
    mtime: entry.mtime,
    birthtime: entry.mtime,
    mtimeMs: entry.mtime.getTime(),
    isFile: () => !entry.isDirectory,
    isDirectory: () => entry.isDirectory,
    isSymbolicLink: () => false,
  });
  const statSync = (path: string) => statsOf(get(path, "stat"));
  function readdirSync(path: string, options?: Options): unknown[] {
    const p = resolve(String(path));
    if (!get(path, "scandir").isDirectory) throw fsError("ENOTDIR", "scandir", String(path));
    const withTypes = typeof options === "object" && options?.withFileTypes;
    const recursive = typeof options === "object" && options?.recursive;
    const names = (
      recursive ? [...tree.keys()].filter((k) => k !== p && k.startsWith(p === "/" ? "/" : `${p}/`)) : children(p)
    )
      .map((k) => k.slice(p === "/" ? 1 : p.length + 1))
      .sort();
    if (!withTypes) return names;
    return names.map((name) => ({ name, parentPath: String(path), ...statsOf(tree.get(`${p === "/" ? "" : p}/${name}`)!) })); // prettier-ignore
  }
  function unlinkSync(path: string) {
    if (get(path, "unlink").isDirectory) throw fsError("EISDIR", "unlink", String(path));
    tree.delete(resolve(String(path)));
  }
  function rmSync(path: string, options?: Options) {
    const p = resolve(String(path));
    const o = typeof options === "object" ? options : undefined;
    const entry = tree.get(p);
    if (!entry) {
      if (o?.force) return;
      throw fsError("ENOENT", "lstat", String(path));
    }
    if (entry.isDirectory && !o?.recursive) throw fsError("EISDIR", "rm", String(path));
    for (const k of [...tree.keys()]) if (k === p || k.startsWith(`${p}/`)) tree.delete(k);
  }
  function rmdirSync(path: string) {
    const p = resolve(String(path));
    get(path, "rmdir");
    if (children(p).length) throw fsError("ENOTEMPTY", "rmdir", String(path));
    tree.delete(p);
  }
  function renameSync(from: string, to: string) {
    get(from, "rename");
    const a = resolve(String(from));
    const b = resolve(String(to));
    for (const k of [...tree.keys()]) {
      if (k !== a && !k.startsWith(`${a}/`)) continue;
      tree.set(b + k.slice(a.length), tree.get(k)!);
      tree.delete(k);
    }
  }
  function copyFileSync(from: string, to: string) {
    writeFileSync(to, readFileSync(from));
  }
  function mkdtempSync(prefix: string) {
    const dir = `${prefix}${Math.random().toString(36).slice(2, 8)}`;
    mkdirSync(dir);
    return dir;
  }
  const accessSync = (path: string) => void get(path, "access");
  const existsSync = (path: string) => tree.has(resolve(String(path)));

  const sync = {
    writeFileSync,
    appendFileSync,
    readFileSync,
    mkdirSync,
    statSync,
    lstatSync: statSync,
    readdirSync,
    unlinkSync,
    rmSync,
    rmdirSync,
    renameSync,
    copyFileSync,
    accessSync,
    mkdtempSync,
  };

  // Asynchronous forms: the work happens now, the answer arrives in a later turn (like I/O).
  const promises: Record<string, (...args: never[]) => Promise<unknown>> = {};
  const callbacks: Record<string, (...args: unknown[]) => void> = {};
  for (const [name, fn] of Object.entries(sync)) {
    const base = name.replace(/Sync$/, "");
    const call = fn as (...args: unknown[]) => unknown;
    const run = (args: unknown[], done: (error: unknown, value?: unknown) => void) => {
      let value: unknown;
      let error: unknown = null;
      try {
        value = call(...args);
      } catch (e) {
        error = e;
      }
      loop.io(() => done(error, value));
    };
    promises[base] = (...args: unknown[]) => new Promise((res, rej) => run(args, (e, v) => (e ? rej(e) : res(v))));
    callbacks[base] = (...args: unknown[]) => {
      const cb = args.pop() as (e: unknown, v?: unknown) => void;
      run(args, (e, v) => (e ? cb(e) : cb(null, v)));
    };
  }

  function createReadStream(path: string, options?: Options & { highWaterMark?: number }) {
    const enc = encodingOf(options);
    const size = (typeof options === "object" && (options as { highWaterMark?: number })?.highWaterMark) || 65536;
    let at = 0;
    let data: Buffer | null = null;
    const stream = new streams.Readable({
      highWaterMark: size,
      read() {
        loop.io(() => {
          try {
            data ??= readFileSync(path) as Buffer;
          } catch (e) {
            return stream.destroy(e as Error);
          }
          if (at >= data.length) return stream.push(null);
          const chunk = data.subarray(at, at + size) as Buffer;
          at += chunk.length;
          stream.push(chunk);
        });
      },
    });
    if (enc) stream.setEncoding(enc);
    return stream;
  }
  function createWriteStream(path: string, options?: Options & { flags?: string }) {
    let started = false;
    const append = typeof options === "object" && (options as { flags?: string })?.flags?.startsWith("a");
    const start = () => {
      if (!started && !append) writeFileSync(path, "");
      started = true;
    };
    return new streams.Writable({
      write(chunk, _enc, cb) {
        try {
          start();
          appendFileSync(path, chunk);
          cb();
        } catch (e) {
          cb(e as Error);
        }
      },
      final(cb) {
        start();
        cb();
      },
    });
  }

  return {
    ...sync,
    ...callbacks,
    existsSync,
    createReadStream,
    createWriteStream,
    promises,
    constants: { F_OK: 0, R_OK: 4, W_OK: 2, X_OK: 1 },
  };
}
