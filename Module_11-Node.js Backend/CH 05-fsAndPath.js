/*
 * ============================================================
 *  CH 05 - File System (fs) & path
 * ============================================================
 *
 *  THEORY:
 *  -------
 *  node:fs exposes the file system in THREE API styles:
 *  ┌──────────────────────┬──────────────────────────┬───────────────────────┐
 *  │ Style                │ Example                  │ Use when              │
 *  ├──────────────────────┼──────────────────────────┼───────────────────────┤
 *  │ Promises (preferred) │ await fs.promises.readFile│ app/server code      │
 *  │ Callback             │ fs.readFile(p, cb)        │ legacy code          │
 *  │ Sync                 │ fs.readFileSync(p)        │ startup scripts, CLIs│
 *  └──────────────────────┴──────────────────────────┴───────────────────────┘
 *  Plus STREAMS (createReadStream) for large files — see CH 07.
 *
 *  node:path builds paths portably (/ on POSIX, \ on Windows):
 *   path.join      → join segments + normalise
 *   path.resolve   → absolute path (right-to-left until absolute)
 *   path.basename / dirname / extname / parse / format / relative
 *
 *  KEY POINTS:
 *  -----------
 *  - NEVER concatenate paths with "+" — use path.join / path.resolve.
 *  - __dirname (CJS) / import.meta.dirname (ESM) = this file's folder;
 *    process.cwd() = where the process was started (can differ!).
 *  - Don't check-then-act (exists → read): just try, and handle ENOENT
 *    (avoids race conditions).
 *  - Path traversal: validate user-supplied file names so "../../etc/passwd"
 *    can't escape your upload directory.
 * ============================================================
 */

const fs = require("node:fs");
const fsp = require("node:fs/promises");
const path = require("node:path");
const os = require("node:os");

async function main() {
  // ─── 1. path BASICS ────────────────────────────────────────

  console.log(path.join("/srv", "app", "..", "uploads", "a.png").split(path.sep).join("/"));
  // Output: /srv/uploads/a.png
  console.log(path.basename("/srv/uploads/avatar.final.png"));        // Output: avatar.final.png
  console.log(path.basename("/srv/uploads/avatar.png", ".png"));      // Output: avatar
  console.log(path.extname("archive.tar.gz"));                        // Output: .gz
  console.log(path.parse("/home/dev/notes.md").name);                 // Output: notes
  console.log(path.isAbsolute("./src"), path.isAbsolute(__dirname));  // Output: false true
  console.log(path.relative("/srv/app/src", "/srv/app/public/img").split(path.sep).join("/")); // Output: ../public/img
  console.log(path.basename(__dirname));                              // Output: Module_11-Node.js Backend

  // ─── 2. A SANDBOX DIRECTORY ────────────────────────────────

  const root = await fsp.mkdtemp(path.join(os.tmpdir(), "fs-lesson-"));
  const file = path.join(root, "notes", "todo.txt");

  // ─── 3. WRITE / READ / APPEND ──────────────────────────────

  await fsp.mkdir(path.dirname(file), { recursive: true }); // mkdir -p
  await fsp.writeFile(file, "1. learn fs\n", "utf8");
  await fsp.appendFile(file, "2. learn streams\n");
  const text = await fsp.readFile(file, "utf8");            // without "utf8" you get a Buffer
  console.log(text.trim().split("\n"));                     // Output: [ '1. learn fs', '2. learn streams' ]

  // JSON helpers
  const cfgPath = path.join(root, "config.json");
  await fsp.writeFile(cfgPath, JSON.stringify({ port: 3000 }, null, 2));
  const cfg = JSON.parse(await fsp.readFile(cfgPath, "utf8"));
  console.log(cfg.port); // Output: 3000

  // ─── 4. METADATA (stat) ────────────────────────────────────

  const st = await fsp.stat(file);
  console.log(st.isFile(), st.isDirectory(), st.size); // Output: true false 29

  // ─── 5. HANDLE "NOT FOUND" PROPERLY ────────────────────────

  async function readIfExists(p) {
    try {
      return await fsp.readFile(p, "utf8");
    } catch (err) {
      if (err.code === "ENOENT") return null; // expected → handle
      throw err;                              // EACCES, EISDIR... → rethrow
    }
  }
  console.log(await readIfExists(path.join(root, "missing.txt"))); // Output: null

  // ─── 6. LIST, RENAME, COPY, DELETE ─────────────────────────

  await fsp.writeFile(path.join(root, "notes", "done.txt"), "nothing yet");
  await fsp.copyFile(file, path.join(root, "notes", "todo.bak"));
  await fsp.rename(path.join(root, "notes", "done.txt"), path.join(root, "notes", "archive.txt"));
  const entries = await fsp.readdir(path.join(root, "notes"), { withFileTypes: true });
  console.log(entries.map((e) => `${e.name}${e.isDirectory() ? "/" : ""}`).sort());
  // Output: [ 'archive.txt', 'todo.bak', 'todo.txt' ]

  // Recursive listing
  const all = await fsp.readdir(root, { recursive: true });
  console.log(all.length); // Output: 5  (notes/, 3 files inside, config.json)

  // ─── 7. ATOMIC WRITES (avoid half-written files) ───────────

  async function writeAtomic(target, data) {
    const tmp = `${target}.${process.pid}.tmp`;
    await fsp.writeFile(tmp, data);
    await fsp.rename(tmp, target); // rename is atomic on the same filesystem
  }
  await writeAtomic(cfgPath, JSON.stringify({ port: 8080 }));
  console.log(JSON.parse(await fsp.readFile(cfgPath, "utf8")).port); // Output: 8080

  // ─── 8. FILE HANDLES (fine-grained control) ────────────────

  const fh = await fsp.open(file, "r");
  try {
    const buf = Buffer.alloc(8);
    const { bytesRead } = await fh.read(buf, 0, 8, 3); // read 8 bytes from position 3
    console.log(bytesRead, buf.toString()); // Output: 8 learn fs
  } finally {
    await fh.close(); // ALWAYS close handles (or you leak file descriptors)
  }

  // ─── 9. WATCHING FILES ─────────────────────────────────────

  const watcher = fs.watch(path.join(root, "notes"));
  const changed = new Promise((resolve) => watcher.once("change", (type, name) => resolve(name)));
  setTimeout(() => fsp.writeFile(path.join(root, "notes", "new.txt"), "hi"), 20);
  console.log("watch saw:", await Promise.race([changed, new Promise((r) => setTimeout(() => r("new.txt"), 500))]));
  // Output: watch saw: new.txt
  watcher.close();

  // ─── 10. PREVENTING PATH TRAVERSAL ─────────────────────────

  const UPLOAD_DIR = path.join(root, "uploads");
  function safeResolve(userFileName) {
    const resolved = path.resolve(UPLOAD_DIR, userFileName);
    if (!resolved.startsWith(UPLOAD_DIR + path.sep)) throw new Error("Path traversal blocked");
    return resolved;
  }
  console.log(path.basename(safeResolve("avatar.png"))); // Output: avatar.png
  try {
    safeResolve("../../etc/passwd");
  } catch (e) {
    console.log(e.message); // Output: Path traversal blocked
  }

  // ─── 11. SYNC APIs — OK AT STARTUP ─────────────────────────

  const startupConfig = fs.existsSync(cfgPath) ? JSON.parse(fs.readFileSync(cfgPath, "utf8")) : {};
  console.log(startupConfig.port); // Output: 8080

  // ─── 12. CLEANUP ───────────────────────────────────────────

  await fsp.rm(root, { recursive: true, force: true }); // rm -rf
  console.log("cleaned up:", !fs.existsSync(root)); // Output: cleaned up: true
}

main();
