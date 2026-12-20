/*
 * ============================================================
 *  CH 06 - Buffer: Working With Binary Data
 * ============================================================
 *
 *  THEORY:
 *  -------
 *  A Buffer is a FIXED-SIZE chunk of raw bytes (0–255) allocated
 *  outside the V8 heap. It's a subclass of Uint8Array. Files, sockets,
 *  crypto and compression all speak Buffers.
 *
 *  CREATING:
 *  ┌──────────────────────────────┬──────────────────────────────────────┐
 *  │ Buffer.from("hi", "utf8")    │ from a string (with encoding)        │
 *  │ Buffer.from([0x68, 0x69])    │ from bytes                           │
 *  │ Buffer.alloc(10)             │ 10 zero-filled bytes (safe)          │
 *  │ Buffer.allocUnsafe(10)       │ uninitialised (fast, may hold old    │
 *  │                              │ memory → fill before exposing!)      │
 *  │ Buffer.concat([a, b])        │ join buffers                         │
 *  └──────────────────────────────┴──────────────────────────────────────┘
 *
 *  ENCODINGS: utf8 (default) · hex · base64 · base64url · latin1 · ascii · utf16le
 *
 *  KEY POINTS:
 *  -----------
 *  - String length ≠ byte length: "₹" is 1 char but 3 UTF-8 bytes.
 *  - buf.subarray() / buf.slice() SHARE memory with the original!
 *  - Splitting a multi-byte UTF-8 character across chunks corrupts it —
 *    use StringDecoder or setEncoding("utf8") on streams.
 *  - Compare secrets with crypto.timingSafeEqual, not ===.
 * ============================================================
 */

const { StringDecoder } = require("node:string_decoder");
const crypto = require("node:crypto");
const zlib = require("node:zlib");

// ─── 1. CREATING & INSPECTING ────────────────────────────────

const hello = Buffer.from("Hello");
console.log(hello);                 // Output: <Buffer 48 65 6c 6c 6f>
console.log(hello.length, hello[0]); // Output: 5 72  (72 = "H")
console.log(hello instanceof Uint8Array); // Output: true

const zeros = Buffer.alloc(4);
console.log(zeros);                 // Output: <Buffer 00 00 00 00>
const filled = Buffer.alloc(3, "a");
console.log(filled.toString());     // Output: aaa

// ─── 2. BYTES vs CHARACTERS ──────────────────────────────────

const rupee = "₹100";
console.log(rupee.length, Buffer.byteLength(rupee)); // Output: 4 6
console.log(Buffer.from("👍").length);               // Output: 4

// ─── 3. ENCODINGS ────────────────────────────────────────────

const data = Buffer.from("Node.js");
console.log(data.toString("hex"));        // Output: 4e6f64652e6a73
console.log(data.toString("base64"));     // Output: Tm9kZS5qcw==
console.log(Buffer.from("Tm9kZS5qcw==", "base64").toString()); // Output: Node.js
console.log(Buffer.from("a+b/c?").toString("base64url")); // Output: YStiL2M_  (URL-safe, no padding)

// HTTP Basic auth header
const basic = "Basic " + Buffer.from("admin:s3cret").toString("base64");
console.log(basic); // Output: Basic YWRtaW46czNjcmV0
const [user, pass] = Buffer.from(basic.slice(6), "base64").toString().split(":");
console.log(user, pass); // Output: admin s3cret

// ─── 4. WRITING & MODIFYING ──────────────────────────────────

const buf = Buffer.alloc(10);
buf.write("Hi!");
buf[3] = 0x21; // "!"
console.log(buf.toString("utf8", 0, 4)); // Output: Hi!!

// ─── 5. SLICES SHARE MEMORY ──────────────────────────────────

const original = Buffer.from("abcdef");
const view = original.subarray(0, 3);
view[0] = 0x58; // "X"
console.log(original.toString()); // Output: Xbcdef  ← original changed!
const copy = Buffer.from(original.subarray(0, 3)); // real copy
copy[0] = 0x59;
console.log(original.toString(), copy.toString()); // Output: Xbcdef Ybc

// ─── 6. CONCAT, COMPARE, SEARCH ──────────────────────────────

const joined = Buffer.concat([Buffer.from("foo"), Buffer.from("bar")]);
console.log(joined.toString(), joined.indexOf("bar"), joined.includes("oob")); // Output: foobar 3 true
console.log(Buffer.compare(Buffer.from("a"), Buffer.from("b"))); // Output: -1
console.log(Buffer.from("x").equals(Buffer.from("x")));          // Output: true

// ─── 7. NUMBERS IN BINARY PROTOCOLS ──────────────────────────

// A tiny binary message: [type:uint8][id:uint32 BE][price:float64 LE]
const msg = Buffer.alloc(13);
msg.writeUInt8(1, 0);
msg.writeUInt32BE(123456, 1);
msg.writeDoubleLE(99.5, 5);
console.log(msg.readUInt8(0), msg.readUInt32BE(1), msg.readDoubleLE(5)); // Output: 1 123456 99.5

// ─── 8. MULTI-BYTE CHARACTERS SPLIT ACROSS CHUNKS ────────────

const euro = Buffer.from("€"); // 3 bytes: e2 82 ac
const chunk1 = euro.subarray(0, 2);
const chunk2 = euro.subarray(2);
console.log(chunk1.toString() + chunk2.toString()); // Output: �� (corrupted)
const decoder = new StringDecoder("utf8");
console.log(decoder.write(chunk1) + decoder.write(chunk2)); // Output: €

// ─── 9. BUFFERS & JSON ───────────────────────────────────────

console.log(JSON.stringify(Buffer.from("hi"))); // Output: {"type":"Buffer","data":[104,105]}
const revived = Buffer.from(JSON.parse('{"type":"Buffer","data":[104,105]}').data);
console.log(revived.toString()); // Output: hi

// ─── 10. CRYPTO & COMPRESSION SPEAK BUFFERS ──────────────────

const digest = crypto.createHash("sha256").update("password").digest();
console.log(digest.length, digest.toString("hex").slice(0, 16)); // Output: 32 5e884898da280471

const token = crypto.randomBytes(16).toString("hex"); // secure random IDs
console.log(token.length); // Output: 32

const a = Buffer.from("expected-signature");
const b = Buffer.from("expected-signature");
console.log(crypto.timingSafeEqual(a, b)); // Output: true  (constant-time compare)

const text = "repeat ".repeat(100);
const gz = zlib.gzipSync(text);
console.log(Buffer.byteLength(text), "→", gz.length < 100, zlib.gunzipSync(gz).toString() === text);
// Output: 700 → true true

// ─── 11. BUFFER ↔ TYPED ARRAYS / ArrayBuffer ─────────────────

const u16 = new Uint16Array([1, 256]);
const fromTyped = Buffer.from(u16.buffer); // shares memory
console.log(fromTyped); // Output: <Buffer 01 00 00 01>  (little-endian)
console.log(new TextEncoder().encode("ok"), new TextDecoder().decode(Buffer.from("ok"))); // Output: Uint8Array(2) [ 111, 107 ] ok
