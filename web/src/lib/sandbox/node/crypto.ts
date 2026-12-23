/** `node:crypto`: hashing, HMAC, scrypt/PBKDF2 and randomness. */
import { hmac } from "@noble/hashes/hmac.js";
import { md5, sha1 } from "@noble/hashes/legacy.js";
import { pbkdf2 } from "@noble/hashes/pbkdf2.js";
import { scrypt } from "@noble/hashes/scrypt.js";
import { sha256, sha384, sha512 } from "@noble/hashes/sha2.js";
import { Buffer } from "./buffer.ts";
import type { Loop } from "./loop.ts";

const HASHES = { md5, sha1, sha256, sha384, sha512 };

function hashOf(name: string) {
  const hash = HASHES[name.toLowerCase().replace("-", "") as keyof typeof HASHES];
  if (!hash) throw Object.assign(new Error("Digest method not supported"), { code: "ERR_OSSL_EVP_UNSUPPORTED" });
  return hash;
}
const bytes = (data: unknown, encoding?: string) =>
  typeof data === "string" ? Buffer.from(data, encoding) : Buffer.from(data as Uint8Array);
/** noble checks the exact prototype in places, so hand it a plain Uint8Array */
const raw = (data: unknown) => Uint8Array.from(bytes(data));

function digester(finish: (input: Uint8Array) => Uint8Array) {
  const parts: Buffer[] = [];
  const api = {
    update(data: unknown, encoding?: string) {
      parts.push(bytes(data, encoding));
      return api;
    },
    digest(encoding?: string) {
      const out = Buffer.from(finish(Uint8Array.from(Buffer.concat(parts))));
      return encoding ? out.toString(encoding) : out;
    },
  };
  return api;
}

interface ScryptOptions {
  N?: number;
  cost?: number;
  r?: number;
  p?: number;
}

export function createCrypto(loop: Loop) {
  const randomBytes = (size: number, cb?: (e: Error | null, b: Buffer) => void) => {
    const out = Buffer.alloc(size);
    for (let i = 0; i < size; i += 65536) crypto.getRandomValues(new Uint8Array(out.buffer, i, Math.min(65536, size - i))); // prettier-ignore
    if (!cb) return out;
    loop.io(() => cb(null, out));
    return undefined;
  };
  const scryptSync = (password: unknown, salt: unknown, length: number, o: ScryptOptions = {}) =>
    Buffer.from(scrypt(raw(password), raw(salt), { N: o.N ?? o.cost ?? 16384, r: o.r ?? 8, p: o.p ?? 1, dkLen: length })); // prettier-ignore
  const pbkdf2Sync = (password: unknown, salt: unknown, c: number, length: number, digest: string) =>
    Buffer.from(pbkdf2(hashOf(digest), raw(password), raw(salt), { c, dkLen: length }));
  const later = (work: () => Buffer, cb: (e: unknown, b?: Buffer) => void) => {
    let out: Buffer | undefined;
    let error: unknown = null;
    try {
      out = work();
    } catch (e) {
      error = e;
    }
    loop.io(() => cb(error, out));
  };

  return {
    randomBytes,
    randomUUID: () => crypto.randomUUID(),
    randomInt(min: number, max?: number) {
      const [lo, hi] = max === undefined ? [0, min] : [min, max];
      return lo + Math.floor((crypto.getRandomValues(new Uint32Array(1))[0] / 2 ** 32) * (hi - lo));
    },
    createHash(name: string) {
      const hash = hashOf(name);
      return digester((input) => hash(input));
    },
    createHmac(name: string, key: unknown) {
      const hash = hashOf(name);
      const k = raw(key);
      return digester((input) => hmac(hash, k, input));
    },
    scryptSync,
    scrypt(password: unknown, salt: unknown, length: number, options: unknown, cb?: (e: unknown, b?: Buffer) => void) {
      const done = (cb ?? options) as (e: unknown, b?: Buffer) => void;
      later(() => scryptSync(password, salt, length, cb ? (options as ScryptOptions) : {}), done);
    },
    pbkdf2Sync,
    pbkdf2(
      password: unknown,
      salt: unknown,
      c: number,
      length: number,
      digest: string,
      cb: (e: unknown, b?: Buffer) => void,
    ) {
      // prettier-ignore
      const native = /^sha-?(1|256|384|512)$/i.exec(digest);
      if (!native) return later(() => pbkdf2Sync(password, salt, c, length, digest), cb);
      // WebCrypto does the heavy work off the main thread, like libuv's thread pool
      const release = loop.hold();
      crypto.subtle
        .importKey("raw", raw(password), "PBKDF2", false, ["deriveBits"])
        .then((key) =>
          crypto.subtle.deriveBits(
            { name: "PBKDF2", hash: `SHA-${native[1]}`, salt: raw(salt), iterations: c },
            key,
            length * 8,
          ),
        ) // prettier-ignore
        .then(
          (bits) => loop.io(() => (release(), cb(null, Buffer.from(new Uint8Array(bits))))),
          (e) => loop.io(() => (release(), cb(e))),
        );
    },
    timingSafeEqual(a: Uint8Array, b: Uint8Array) {
      if (a.byteLength !== b.byteLength) {
        throw Object.assign(new RangeError("Input buffers must have the same byte length"), { code: "ERR_CRYPTO_TIMING_SAFE_EQUAL_LENGTH" }); // prettier-ignore
      }
      let diff = 0;
      for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i];
      return diff === 0;
    },
    webcrypto: crypto,
    subtle: crypto.subtle,
  };
}
