/*
 * ============================================================
 *  CH 07 - Streams & Backpressure
 * ============================================================
 *
 *  THEORY:
 *  -------
 *  A stream processes data PIECE BY PIECE ("chunks") instead of loading
 *  it all into memory. A 10 GB log file can be processed with ~64 KB of RAM.
 *
 *  FOUR STREAM TYPES:
 *  ┌────────────┬──────────────────────────────┬──────────────────────────┐
 *  │ Readable   │ source of data               │ fs.createReadStream,     │
 *  │            │                              │ http request (server)    │
 *  │ Writable   │ destination                  │ fs.createWriteStream,    │
 *  │            │                              │ http response (server)   │
 *  │ Duplex     │ both (independent)           │ TCP socket               │
 *  │ Transform  │ duplex that MODIFIES data    │ zlib.createGzip, crypto  │
 *  └────────────┴──────────────────────────────┴──────────────────────────┘
 *
 *  BACKPRESSURE:
 *   If the producer is faster than the consumer, data piles up in memory.
 *   writable.write() returns FALSE when its buffer exceeds highWaterMark
 *   → the producer must PAUSE until the 'drain' event.
 *   pipe() / pipeline() handle this automatically.
 *
 *  KEY POINTS:
 *  -----------
 *  - Prefer stream.pipeline() (or its promise version) over .pipe():
 *    it forwards errors and destroys all streams on failure.
 *  - Readables are async iterable: for await (const chunk of readable).
 *  - objectMode streams pass JS objects instead of bytes.
 *  - Web Streams (ReadableStream) exist too — fetch() bodies use them;
 *    Readable.fromWeb / toWeb convert between the two.
 * ============================================================
 */

const fs = require("node:fs");
const fsp = require("node:fs/promises");
const path = require("node:path");
const os = require("node:os");
const zlib = require("node:zlib");
const { Readable, Writable, Transform, PassThrough } = require("node:stream");
const { pipeline } = require("node:stream/promises");

async function main() {
  const dir = await fsp.mkdtemp(path.join(os.tmpdir(), "streams-"));
  const bigFile = path.join(dir, "access.log");

  // ─── 1. WRITABLE STREAM — GENERATE A "LARGE" LOG FILE ──────

  await new Promise((resolve, reject) => {
    const out = fs.createWriteStream(bigFile);
    let i = 0;
    const total = 50_000;
    function writeSome() {
      let ok = true;
      while (i < total && ok) {
        const status = i % 10 === 0 ? 500 : 200;
        ok = out.write(`2025-01-01T00:00:00Z GET /api/items/${i} ${status}\n`); // false = buffer full
        i++;
      }
      if (i < total) out.once("drain", writeSome); // BACKPRESSURE: wait, then continue
      else out.end();
    }
    out.on("finish", resolve).on("error", reject);
    writeSome();
  });
  const { size } = await fsp.stat(bigFile);
  console.log("log file > 1MB:", size > 1_000_000); // Output: log file > 1MB: true

  // ─── 2. READABLE STREAM — CHUNKS ───────────────────────────

  let chunks = 0;
  let bytes = 0;
  for await (const chunk of fs.createReadStream(bigFile, { highWaterMark: 64 * 1024 })) {
    chunks++;
    bytes += chunk.length;
  }
  console.log("read in multiple 64KB chunks:", chunks > 1, bytes === size); // Output: ... true true

  // ─── 3. LINE-BY-LINE PROCESSING (readline) ─────────────────

  const readline = require("node:readline");
  const rl = readline.createInterface({ input: fs.createReadStream(bigFile), crlfDelay: Infinity });
  let errors = 0;
  for await (const line of rl) if (line.endsWith(" 500")) errors++;
  console.log("500 errors:", errors); // Output: 500 errors: 5000

  // ─── 4. CUSTOM TRANSFORM STREAM ────────────────────────────

  class ErrorFilter extends Transform {
    #rest = "";
    _transform(chunk, _enc, callback) {
      const lines = (this.#rest + chunk.toString()).split("\n");
      this.#rest = lines.pop(); // keep the partial last line for the next chunk
      for (const line of lines) if (line.endsWith(" 500")) this.push(line + "\n");
      callback();
    }
    _flush(callback) {
      if (this.#rest.endsWith(" 500")) this.push(this.#rest + "\n");
      callback();
    }
  }

  // ─── 5. pipeline: read → filter → gzip → write ─────────────

  const errorsGz = path.join(dir, "errors.log.gz");
  await pipeline(fs.createReadStream(bigFile), new ErrorFilter(), zlib.createGzip(), fs.createWriteStream(errorsGz));
  const gzSize = (await fsp.stat(errorsGz)).size;
  console.log("compressed error log is tiny:", gzSize < size / 20); // Output: ... true

  // Round-trip check: gunzip and count lines
  let lines = 0;
  await pipeline(
    fs.createReadStream(errorsGz),
    zlib.createGunzip(),
    new Writable({
      write(chunk, _e, cb) {
        lines += chunk.toString().split("\n").length - 1; // count newlines (a line may span chunks!)
        cb();
      },
    })
  );
  console.log("lines after gunzip:", lines); // Output: lines after gunzip: 5000

  // ─── 6. OBJECT MODE ────────────────────────────────────────

  const users = Readable.from([
    { name: "ana", active: true },
    { name: "ben", active: false },
    { name: "cy", active: true },
  ]); // Readable.from(iterable) → objectMode by default
  const toCsv = new Transform({
    objectMode: true,
    transform(user, _e, cb) {
      if (user.active) cb(null, `${user.name.toUpperCase()},active\n`);
      else cb(); // drop inactive users
    },
  });
  let csv = "";
  await pipeline(users, toCsv, new Writable({ write(c, _e, cb) { csv += c; cb(); } }));
  console.log(csv.trim().split("\n")); // Output: [ 'ANA,active', 'CY,active' ]

  // ─── 7. ERROR HANDLING IN PIPELINES ────────────────────────

  const failing = new Transform({
    transform(chunk, _e, cb) {
      cb(new Error("corrupt chunk"));
    },
  });
  try {
    await pipeline(Readable.from(["a", "b"]), failing, new PassThrough());
  } catch (e) {
    console.log("pipeline failed cleanly:", e.message); // Output: pipeline failed cleanly: corrupt chunk
  }

  // ─── 8. BACKPRESSURE, VISUALISED ───────────────────────────

  const slowConsumer = new Writable({
    highWaterMark: 4, // tiny buffer (bytes)
    write(chunk, _e, cb) {
      setTimeout(cb, 1); // slow disk/network
    },
  });
  const firstWrite = slowConsumer.write("12345678"); // exceeds highWaterMark
  console.log("write() returned:", firstWrite, "→ wait for 'drain'"); // Output: write() returned: false → wait for 'drain'
  await new Promise((r) => slowConsumer.once("drain", r));
  console.log("drained, safe to write again"); // Output: drained, safe to write again

  // ─── 9. HTTP + STREAMS (reference) ─────────────────────────

  /*
     // Serve a huge file without loading it into memory:
     http.createServer((req, res) => {
       res.setHeader("Content-Type", "text/plain");
       res.setHeader("Content-Encoding", "gzip");
       pipeline(fs.createReadStream("huge.log"), zlib.createGzip(), res).catch(() => res.destroy());
     });

     // Upload directly to disk (req is a Readable):
     pipeline(req, fs.createWriteStream(dest));
  */

  // ─── 10. WEB STREAMS INTEROP ───────────────────────────────

  const webStream = Readable.toWeb(Readable.from(["web", "streams"]));
  const reader = webStream.getReader();
  const parts = [];
  for (let r = await reader.read(); !r.done; r = await reader.read()) parts.push(r.value);
  console.log(parts.join(" ")); // Output: web streams

  await fsp.rm(dir, { recursive: true, force: true });
}

main();
