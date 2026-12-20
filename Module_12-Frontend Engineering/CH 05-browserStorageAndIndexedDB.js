/*
 * ============================================================
 *  CH 05 - Browser Storage: localStorage, sessionStorage,
 *          Cookies, IndexedDB & Cache Storage
 * ============================================================
 *
 *  THEORY:
 *  -------
 *  ┌────────────────┬────────────┬──────────────┬──────────┬─────────────────────────┐
 *  │ Storage        │ Capacity   │ Lifetime     │ API      │ Best for                │
 *  ├────────────────┼────────────┼──────────────┼──────────┼─────────────────────────┤
 *  │ localStorage   │ ~5 MB      │ until cleared│ sync     │ small prefs, progress,  │
 *  │                │ per origin │              │ strings  │ theme, drafts           │
 *  │ sessionStorage │ ~5 MB      │ tab session  │ sync     │ per-tab wizard state    │
 *  │ Cookies        │ ~4 KB each │ Expires/     │ strings  │ auth/session ids (sent  │
 *  │                │            │ Max-Age      │          │ to the server!)         │
 *  │ IndexedDB      │ large (% of│ until cleared│ async,   │ offline data, big lists,│
 *  │                │ disk)      │              │ objects  │ files/blobs             │
 *  │ Cache Storage  │ large      │ until cleared│ async    │ HTTP responses for      │
 *  │                │            │              │          │ offline (service worker)│
 *  └────────────────┴────────────┴──────────────┴──────────┴─────────────────────────┘
 *
 *  KEY POINTS:
 *  -----------
 *  - Web Storage stores STRINGS only → JSON.stringify / JSON.parse.
 *  - It is SYNCHRONOUS (blocks the main thread) → keep values small.
 *  - Any script on the page (incl. XSS) can read it → never store auth tokens.
 *  - setItem can throw QuotaExceededError (and in some private modes).
 *  - The "storage" event fires in OTHER tabs of the same origin → sync tabs.
 *  - VERSION your stored data so you can migrate it later.
 *  - Private browsing / Safari ITP may evict storage; treat it as a cache.
 * ============================================================
 */

// ─── 1. localStorage BASICS ──────────────────────────────────

localStorage.setItem("theme", "dark");
console.log(localStorage.getItem("theme"));    // Output: dark
console.log(localStorage.getItem("missing"));  // Output: null
localStorage.setItem("count", 5);              // coerced to "5"
console.log(typeof localStorage.getItem("count")); // Output: string
localStorage.removeItem("count");
console.log(localStorage.length >= 1);         // Output: true

// Objects must be serialised
localStorage.setItem("bad", { a: 1 });
console.log(localStorage.getItem("bad"));      // Output: [object Object]  ← classic mistake
localStorage.setItem("good", JSON.stringify({ a: 1 }));
console.log(JSON.parse(localStorage.getItem("good")).a); // Output: 1

// ─── 2. A SAFE, VERSIONED, TYPED STORAGE WRAPPER ─────────────

function createStore(key, { version, defaults, migrate = {} }) {
  function read() {
    try {
      const raw = localStorage.getItem(key);
      if (!raw) return structuredClone(defaults);
      let { v, data } = JSON.parse(raw);
      while (v < version) {
        data = migrate[v]?.(data) ?? data; // step-by-step migrations: 1→2, 2→3...
        v++;
      }
      return { ...structuredClone(defaults), ...data };
    } catch {
      return structuredClone(defaults); // corrupted JSON → fall back, never crash the app
    }
  }
  function write(data) {
    try {
      localStorage.setItem(key, JSON.stringify({ v: version, data }));
      return true;
    } catch (e) {
      console.warn("storage write failed:", e.name); // QuotaExceededError / SecurityError
      return false;
    }
  }
  return {
    get: read,
    set: (patch) => write({ ...read(), ...patch }),
    clear: () => localStorage.removeItem(key),
  };
}

// Simulate data saved by an OLD app version (v1 stored "xp" as a string)
localStorage.setItem("learning:progress", JSON.stringify({ v: 1, data: { xp: "120", completed: ["closures"] } }));
const progress = createStore("learning:progress", {
  version: 2,
  defaults: { xp: 0, completed: [], streak: 0 },
  migrate: { 1: (d) => ({ ...d, xp: Number(d.xp) }) },
});
console.log(progress.get());              // Output: { xp: 120, completed: [ 'closures' ], streak: 0 }
progress.set({ xp: progress.get().xp + 30, streak: 1 });
console.log(progress.get().xp);           // Output: 150

localStorage.setItem("learning:progress", "{corrupt json");
console.log(progress.get().xp);           // Output: 0  (graceful fallback)

// ─── 3. sessionStorage — PER TAB ─────────────────────────────

sessionStorage.setItem("checkout-step", "2");
console.log(sessionStorage.getItem("checkout-step")); // Output: 2
// Opening the site in a NEW tab starts with empty sessionStorage.

// ─── 4. SYNCING TABS WITH THE storage EVENT ──────────────────

window.addEventListener("storage", (e) => {
  // Fires in OTHER tabs only (not the tab that wrote)
  if (e.key === "theme") document.documentElement.dataset.theme = e.newValue;
});

// ─── 5. COOKIES FROM JS (document.cookie) ────────────────────

document.cookie = "lang=en; path=/; max-age=31536000; samesite=lax";
document.cookie = "consent=yes; path=/";
const cookies = Object.fromEntries(document.cookie.split("; ").filter(Boolean).map((c) => c.split("=")));
console.log(cookies.lang, cookies.consent); // Output: en yes
// HttpOnly cookies (sessions!) are invisible to document.cookie — by design.

// ─── 6. IndexedDB — ASYNC OBJECT DATABASE ────────────────────

// Tiny promise wrapper (libraries: idb, Dexie)
function openDb(name, version, upgrade) {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(name, version);
    req.onupgradeneeded = () => upgrade(req.result);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}
const tx = (db, store, mode, fn) =>
  new Promise((resolve, reject) => {
    const t = db.transaction(store, mode);
    const result = fn(t.objectStore(store));
    t.oncomplete = () => resolve(result?.result ?? result);
    t.onerror = () => reject(t.error);
  });

async function indexedDbDemo() {
  if (typeof indexedDB === "undefined") {
    console.log("IndexedDB not available here — run this lesson in a browser"); // (e.g. jsdom)
    return;
  }
  const db = await openDb("lesson-db", 1, (d) => {
    const notes = d.createObjectStore("notes", { keyPath: "id", autoIncrement: true });
    notes.createIndex("byTag", "tag");
  });
  await tx(db, "notes", "readwrite", (s) => {
    s.add({ title: "Closures", tag: "js", body: "..." });
    s.add({ title: "Generics", tag: "ts", body: "..." });
    s.add({ title: "Event loop", tag: "js", body: "..." });
  });
  const jsNotes = await tx(db, "notes", "readonly", (s) => s.index("byTag").getAll("js"));
  console.log(jsNotes.map((n) => n.title)); // Output: [ 'Closures', 'Event loop' ]
  db.close();
  indexedDB.deleteDatabase("lesson-db");
}
indexedDbDemo();

// ─── 7. STORAGE QUOTA & PERSISTENCE (reference) ──────────────

/*
   const { usage, quota } = await navigator.storage.estimate();
   console.log(`${(usage / 1e6).toFixed(1)} MB of ${(quota / 1e6).toFixed(0)} MB used`);
   await navigator.storage.persist();   // ask the browser not to evict our data
*/

// ─── 8. CLEANUP ──────────────────────────────────────────────

["theme", "bad", "good", "learning:progress"].forEach((k) => localStorage.removeItem(k));
sessionStorage.clear();
