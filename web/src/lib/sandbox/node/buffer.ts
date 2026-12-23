/** `Buffer` on top of Uint8Array. */
export type Encoding = "utf8" | "utf-8" | "hex" | "base64" | "base64url" | "latin1" | "binary" | "ascii" | "utf16le" | "ucs2"; // prettier-ignore

const encoder = new TextEncoder();

function encode(text: string, encoding = "utf8"): Uint8Array {
  switch (encoding.toLowerCase()) {
    case "utf8":
    case "utf-8":
      return encoder.encode(text);
    case "hex": {
      const clean = /^(?:[0-9a-f]{2})*/i.exec(text)![0];
      return Uint8Array.from({ length: clean.length / 2 }, (_, i) => parseInt(clean.slice(i * 2, i * 2 + 2), 16));
    }
    case "base64":
    case "base64url": {
      const b64 = text
        .replace(/-/g, "+")
        .replace(/_/g, "/")
        .replace(/[^A-Za-z0-9+/]/g, "");
      const bin = atob(b64.slice(0, b64.length - (b64.length % 4 === 1 ? 1 : 0)));
      return Uint8Array.from(bin, (c) => c.charCodeAt(0));
    }
    case "latin1":
    case "binary":
    case "ascii":
      return Uint8Array.from({ length: text.length }, (_, i) => text.charCodeAt(i) & 255);
    case "utf16le":
    case "ucs2": {
      const out = new Uint8Array(text.length * 2);
      for (let i = 0; i < text.length; i++) new DataView(out.buffer).setUint16(i * 2, text.charCodeAt(i), true);
      return out;
    }
    default:
      throw Object.assign(new TypeError(`Unknown encoding: ${encoding}`), { code: "ERR_UNKNOWN_ENCODING" });
  }
}

function decode(bytes: Uint8Array, encoding = "utf8"): string {
  const latin = () => Array.from(bytes, (b) => String.fromCharCode(b)).join("");
  switch (encoding.toLowerCase()) {
    case "utf8":
    case "utf-8":
      return new TextDecoder("utf-8", { ignoreBOM: true }).decode(bytes);
    case "hex":
      return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
    case "base64":
      return btoa(latin());
    case "base64url":
      return btoa(latin()).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
    case "latin1":
    case "binary":
      return latin();
    case "ascii":
      return Array.from(bytes, (b) => String.fromCharCode(b & 127)).join("");
    case "utf16le":
    case "ucs2":
      return new TextDecoder("utf-16le").decode(bytes);
    default:
      throw Object.assign(new TypeError(`Unknown encoding: ${encoding}`), { code: "ERR_UNKNOWN_ENCODING" });
  }
}

type Source = string | ArrayBuffer | ArrayLike<number> | { type: "Buffer"; data: number[] };

export class Buffer extends Uint8Array {
  /** lets the console formatter print `<Buffer 68 69>` */
  static readonly isShimBuffer = true;

  static from(value: unknown, encodingOrOffset?: unknown, length?: unknown): Buffer {
    const v = value as Source;
    if (typeof v === "string") return Buffer.wrap(encode(v, encodingOrOffset as string | undefined));
    if (v instanceof ArrayBuffer) {
      return new Buffer(v, encodingOrOffset as number | undefined, length as number | undefined);
    }
    if (v && typeof v === "object") {
      const data = "data" in v ? v.data : v;
      return Buffer.wrap(Uint8Array.from(data as ArrayLike<number>));
    }
    throw Object.assign(new TypeError(`The first argument must be of type string or an instance of Buffer or Array. Received ${typeof v}`), { code: "ERR_INVALID_ARG_TYPE" }); // prettier-ignore
  }
  private static wrap(bytes: Uint8Array): Buffer {
    return new Buffer(bytes.buffer as ArrayBuffer, bytes.byteOffset, bytes.byteLength);
  }
  static alloc(size: number, fill: string | number = 0, encoding?: string): Buffer {
    const out = new Buffer(size);
    if (fill !== 0) out.fill(fill, 0, size, encoding);
    return out;
  }
  static allocUnsafe(size: number) {
    return new Buffer(size);
  }
  static concat(list: Uint8Array[], total = list.reduce((n, b) => n + b.length, 0)): Buffer {
    const out = new Buffer(total);
    let at = 0;
    for (const b of list) {
      if (at >= total) break;
      out.set(b.subarray(0, total - at), at);
      at += b.length;
    }
    return out;
  }
  static byteLength(value: string | ArrayBufferView, encoding?: string) {
    return typeof value === "string" ? encode(value, encoding).length : value.byteLength;
  }
  static isBuffer(value: unknown): value is Buffer {
    return value instanceof Buffer;
  }
  static isEncoding(encoding: string) {
    return /^(utf-?8|hex|base64(url)?|latin1|binary|ascii|utf16le|ucs2)$/i.test(encoding);
  }
  static compare(a: Uint8Array, b: Uint8Array) {
    for (let i = 0; i < Math.min(a.length, b.length); i++) if (a[i] !== b[i]) return a[i] < b[i] ? -1 : 1;
    return Math.sign(a.length - b.length);
  }

  toString(encoding?: string | number, start = 0, end = this.length): string {
    return decode(Uint8Array.prototype.subarray.call(this, start, end), typeof encoding === "string" ? encoding : "utf8"); // prettier-ignore
  }
  toJSON() {
    return { type: "Buffer" as const, data: Array.from(this) };
  }
  // Node's slice is a view, unlike Uint8Array's copy
  slice(start?: number, end?: number): Buffer {
    return this.subarray(start, end) as Buffer;
  }
  write(text: string, offset: number | string = 0, length?: number | string, encoding?: string) {
    const enc = typeof offset === "string" ? offset : typeof length === "string" ? length : encoding;
    const at = typeof offset === "number" ? offset : 0;
    const max = typeof length === "number" ? length : this.length - at;
    const bytes = encode(text, enc).subarray(0, Math.min(max, this.length - at));
    this.set(bytes, at);
    return bytes.length;
  }
  override fill(value: unknown, start = 0, end = this.length, encoding?: string): this {
    const bytes = typeof value === "string" ? encode(value, encoding) : typeof value === "number" ? [value & 255] : (value as Uint8Array); // prettier-ignore
    for (let i = start, j = 0; i < end && bytes.length; i++, j++) this[i] = bytes[j % bytes.length];
    return this;
  }
  equals(other: Uint8Array) {
    return Buffer.compare(this, other) === 0;
  }
  compare(other: Uint8Array) {
    return Buffer.compare(this, other);
  }
  copy(target: Uint8Array, targetStart = 0, start = 0, end = this.length) {
    const part = this.subarray(start, Math.min(end, start + target.length - targetStart));
    target.set(part, targetStart);
    return part.length;
  }
  override indexOf(value: unknown, from = 0): number {
    if (typeof value === "number") return Uint8Array.prototype.indexOf.call(this, value, from);
    const needle = typeof value === "string" ? encode(value) : (value as Uint8Array);
    for (let i = from; i + needle.length <= this.length; i++) if (needle.every((b, j) => this[i + j] === b)) return i;
    return -1;
  }
  override includes(value: unknown, from = 0): boolean {
    return this.indexOf(value, from) !== -1;
  }
  private view() {
    return new DataView(this.buffer, this.byteOffset, this.byteLength);
  }
  readUInt8(at = 0) {
    return this.view().getUint8(at);
  }
  readUInt16BE(at = 0) {
    return this.view().getUint16(at, false);
  }
  readUInt16LE(at = 0) {
    return this.view().getUint16(at, true);
  }
  readUInt32BE(at = 0) {
    return this.view().getUint32(at, false);
  }
  readUInt32LE(at = 0) {
    return this.view().getUint32(at, true);
  }
  readInt8(at = 0) {
    return this.view().getInt8(at);
  }
  readInt32BE(at = 0) {
    return this.view().getInt32(at, false);
  }
  writeUInt8(value: number, at = 0) {
    this.view().setUint8(at, value);
    return at + 1;
  }
  writeUInt16BE(value: number, at = 0) {
    this.view().setUint16(at, value, false);
    return at + 2;
  }
  writeUInt16LE(value: number, at = 0) {
    this.view().setUint16(at, value, true);
    return at + 2;
  }
  writeUInt32BE(value: number, at = 0) {
    this.view().setUint32(at, value, false);
    return at + 4;
  }
  writeUInt32LE(value: number, at = 0) {
    this.view().setUint32(at, value, true);
    return at + 4;
  }
  readInt16BE(at = 0) {
    return this.view().getInt16(at, false);
  }
  writeInt16BE(value: number, at = 0) {
    this.view().setInt16(at, value, false);
    return at + 2;
  }
  readInt16LE(at = 0) {
    return this.view().getInt16(at, true);
  }
  writeInt16LE(value: number, at = 0) {
    this.view().setInt16(at, value, true);
    return at + 2;
  }
  readFloatBE(at = 0) {
    return this.view().getFloat32(at, false);
  }
  writeFloatBE(value: number, at = 0) {
    this.view().setFloat32(at, value, false);
    return at + 4;
  }
  readFloatLE(at = 0) {
    return this.view().getFloat32(at, true);
  }
  writeFloatLE(value: number, at = 0) {
    this.view().setFloat32(at, value, true);
    return at + 4;
  }
  readDoubleBE(at = 0) {
    return this.view().getFloat64(at, false);
  }
  writeDoubleBE(value: number, at = 0) {
    this.view().setFloat64(at, value, false);
    return at + 8;
  }
  readDoubleLE(at = 0) {
    return this.view().getFloat64(at, true);
  }
  writeDoubleLE(value: number, at = 0) {
    this.view().setFloat64(at, value, true);
    return at + 8;
  }
  readBigInt64BE(at = 0) {
    return this.view().getBigInt64(at, false);
  }
  writeBigInt64BE(value: bigint, at = 0) {
    this.view().setBigInt64(at, value, false);
    return at + 8;
  }
  readBigInt64LE(at = 0) {
    return this.view().getBigInt64(at, true);
  }
  writeBigInt64LE(value: bigint, at = 0) {
    this.view().setBigInt64(at, value, true);
    return at + 8;
  }
  readBigUInt64BE(at = 0) {
    return this.view().getBigUint64(at, false);
  }
  writeBigUInt64BE(value: bigint, at = 0) {
    this.view().setBigUint64(at, value, false);
    return at + 8;
  }
  readBigUInt64LE(at = 0) {
    return this.view().getBigUint64(at, true);
  }
  writeBigUInt64LE(value: bigint, at = 0) {
    this.view().setBigUint64(at, value, true);
    return at + 8;
  }
  writeInt8(value: number, at = 0) {
    this.view().setInt8(at, value);
    return at + 1;
  }
  writeInt32BE(value: number, at = 0) {
    this.view().setInt32(at, value, false);
    return at + 4;
  }
  readInt32LE(at = 0) {
    return this.view().getInt32(at, true);
  }
}
