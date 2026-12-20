/*
 * ============================================================
 *  CH 07 - Web Workers: Keeping the UI Thread Free
 * ============================================================
 *
 *  THEORY:
 *  -------
 *  The browser's MAIN thread runs your JS AND handles input, layout and
 *  painting. A 300ms computation = a frozen page for 300ms (bad INP).
 *  Web Workers run JS on BACKGROUND threads.
 *
 *  ┌────────────────────┬───────────────────────────────────────────────┐
 *  │ Dedicated Worker   │ owned by one page; most common                │
 *  │ Shared Worker      │ shared by tabs of the same origin             │
 *  │ Service Worker     │ network proxy: offline, caching, push (PWA)   │
 *  │ Worklets           │ tiny specialised threads (audio, paint)       │
 *  └────────────────────┴───────────────────────────────────────────────┘
 *
 *  WHAT WORKERS CAN'T DO: touch the DOM, window, document, localStorage.
 *  WHAT THEY CAN DO: fetch, IndexedDB, WebSockets, timers, crypto,
 *  OffscreenCanvas, importScripts / ES module imports.
 *
 *  MESSAGING:
 *   worker.postMessage(data)          → data is STRUCTURED-CLONED (copied)
 *   worker.postMessage(buf, [buf])    → ArrayBuffer TRANSFERRED (zero copy)
 *   self.onmessage / worker.onmessage → receive
 *
 *  KEY POINTS:
 *  -----------
 *  - Use workers for: parsing big JSON/CSV, image/video processing,
 *    search indexing, syntax highlighting, encryption, diffing.
 *  - Workers cost startup time + memory → reuse them (a pool).
 *  - Bundlers: new Worker(new URL("./worker.js", import.meta.url), { type: "module" })
 *  - Libraries like Comlink turn postMessage into normal async calls.
 * ============================================================
 */

// Worker source inlined via Blob URL so this lesson is one file.
const workerSource = `
  // ── runs on a background thread ──
  const isPrime = (n) => { if (n < 2) return false; for (let i = 2; i * i <= n; i++) if (n % i === 0) return false; return true; };

  self.onmessage = ({ data }) => {
    if (data.type === "countPrimes") {
      let count = 0;
      for (let n = 0; n < data.limit; n++) {
        if (isPrime(n)) count++;
        if (n % 200000 === 0) self.postMessage({ type: "progress", pct: Math.round((n / data.limit) * 100) });
      }
      self.postMessage({ type: "done", count });
    }
    if (data.type === "invert") {
      const pixels = new Uint8ClampedArray(data.buffer);
      for (let i = 0; i < pixels.length; i += 4) {        // RGBA
        pixels[i] = 255 - pixels[i];
        pixels[i + 1] = 255 - pixels[i + 1];
        pixels[i + 2] = 255 - pixels[i + 2];
      }
      self.postMessage({ type: "inverted", buffer: pixels.buffer }, [pixels.buffer]); // transfer back
    }
  };
`;

function createWorker() {
  const url = URL.createObjectURL(new Blob([workerSource], { type: "text/javascript" }));
  const worker = new Worker(url);
  URL.revokeObjectURL(url);
  return worker;
}

// ─── 1. PROMISE WRAPPER AROUND postMessage ───────────────────

function runInWorker(worker, message, transfer = [], onProgress) {
  return new Promise((resolve, reject) => {
    const onMessage = ({ data }) => {
      if (data.type === "progress") return onProgress?.(data.pct);
      worker.removeEventListener("message", onMessage);
      resolve(data);
    };
    worker.addEventListener("message", onMessage);
    worker.addEventListener("error", reject, { once: true });
    worker.postMessage(message, transfer);
  });
}

async function main() {
  if (typeof Worker === "undefined") {
    console.log("Web Workers are not available here — open this lesson in a browser (playground.html).");
    return;
  }
  const worker = createWorker();

  // ─── 2. HEAVY WORK WITHOUT FREEZING THE PAGE ──────────────

  let frames = 0;
  const countFrames = () => {
    frames++;
    if (running) requestAnimationFrame(countFrames);
  };
  let running = true;
  requestAnimationFrame(countFrames);

  const t = performance.now();
  const { count } = await runInWorker(worker, { type: "countPrimes", limit: 2_000_000 }, [], (pct) => console.log(`progress ${pct}%`));
  running = false;
  console.log(`primes below 2M: ${count} in ${Math.round(performance.now() - t)}ms`); // Output: primes below 2M: 148933 in …ms
  console.log("UI kept painting frames meanwhile:", frames > 1); // Output: UI kept painting frames meanwhile: true

  // ─── 3. TRANSFERABLE OBJECTS (ZERO-COPY) ──────────────────

  const pixels = new Uint8ClampedArray(4 * 1000 * 1000).fill(200); // 1 megapixel RGBA image
  const sizeBefore = pixels.buffer.byteLength;
  const promise = runInWorker(worker, { type: "invert", buffer: pixels.buffer }, [pixels.buffer]);
  console.log("bytes before:", sizeBefore, "| after transfer (detached):", pixels.buffer.byteLength); // Output: bytes before: 4000000 | after transfer (detached): 0
  const { buffer } = await promise;
  console.log("first pixel inverted:", new Uint8ClampedArray(buffer)[0]); // Output: first pixel inverted: 55

  // ─── 4. ERROR HANDLING & TERMINATION ──────────────────────

  worker.terminate(); // free the thread when the feature is done (or on unmount)
  console.log("worker terminated"); // Output: worker terminated
}

main();

// ─── 5. SERVICE WORKER — OFFLINE CACHING (reference) ─────────

/*
   // main.js
   if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js");

   // sw.js — "stale-while-revalidate" for static assets
   self.addEventListener("install", (e) =>
     e.waitUntil(caches.open("v1").then((c) => c.addAll(["/", "/app.css", "/app.js", "/offline.html"]))));

   self.addEventListener("fetch", (e) => {
     if (e.request.method !== "GET") return;
     e.respondWith(caches.open("v1").then(async (cache) => {
       const cached = await cache.match(e.request);
       const network = fetch(e.request).then((res) => { cache.put(e.request, res.clone()); return res; })
                                       .catch(() => cached ?? caches.match("/offline.html"));
       return cached ?? network;
     }));
   });
   // Frameworks: Workbox, next-pwa, vite-plugin-pwa.
*/

// ─── 6. COMLINK (reference) ──────────────────────────────────

/*
   // worker.js
   import * as Comlink from "comlink";
   Comlink.expose({ countPrimes: (limit) => { ... return count; } });

   // main.js
   const api = Comlink.wrap(new Worker(new URL("./worker.js", import.meta.url), { type: "module" }));
   const count = await api.countPrimes(2_000_000);   // looks like a normal async call
*/
