/*
 * ============================================================
 *  CH 06 - Observers: Intersection, Resize, Mutation & Performance
 * ============================================================
 *
 *  THEORY:
 *  -------
 *  Observers let the BROWSER notify you about changes efficiently,
 *  instead of you polling or listening to expensive scroll/resize events.
 *
 *  ┌──────────────────────┬──────────────────────────────┬──────────────────────────────┐
 *  │ Observer             │ Notifies when…               │ Use cases                    │
 *  ├──────────────────────┼──────────────────────────────┼──────────────────────────────┤
 *  │ IntersectionObserver │ an element enters/leaves the │ lazy-load images, infinite   │
 *  │                      │ viewport (or a container)    │ scroll, "seen" analytics,    │
 *  │                      │                              │ scroll-spy, animations       │
 *  │ ResizeObserver       │ an ELEMENT's size changes    │ responsive components,       │
 *  │                      │                              │ charts, virtualised lists    │
 *  │ MutationObserver     │ DOM nodes/attributes/text    │ 3rd-party widget changes,    │
 *  │                      │ change                       │ auto-linking, dev tools      │
 *  │ PerformanceObserver  │ performance entries appear   │ Web Vitals, long tasks       │
 *  └──────────────────────┴──────────────────────────────┴──────────────────────────────┘
 *
 *  KEY POINTS:
 *  -----------
 *  - Callbacks are BATCHED and async (MutationObserver = microtask).
 *  - Always disconnect()/unobserve() when done (component unmount).
 *  - IntersectionObserver options: root (null = viewport), rootMargin
 *    ("200px" = start loading before it's visible), threshold (0–1).
 *  - Avoid changing an observed element's size inside its own
 *    ResizeObserver callback (infinite loop warnings).
 * ============================================================
 */

const app = document.getElementById("app");
const supports = (name) => typeof window[name] === "function";

// ─── 1. MutationObserver ─────────────────────────────────────

const box = document.createElement("div");
box.id = "box";
app.append(box);

const mutations = [];
const mo = new MutationObserver((records) => {
  for (const r of records) {
    if (r.type === "childList") mutations.push(`+${r.addedNodes.length} -${r.removedNodes.length} nodes`);
    if (r.type === "attributes") mutations.push(`attr ${r.attributeName}: ${r.oldValue} → ${box.getAttribute(r.attributeName)}`);
  }
});
mo.observe(box, { childList: true, attributes: true, attributeOldValue: true, subtree: true });

box.append(document.createElement("span"), document.createElement("span"));
box.setAttribute("data-state", "loading");
box.setAttribute("data-state", "ready");
box.firstChild.remove();

queueMicrotask(() => {
  // records are delivered together, AFTER the synchronous code above
  console.log(mutations);
  // Output: [ '+2 -0 nodes', 'attr data-state: null → ready', 'attr data-state: loading → ready', '+0 -1 nodes' ]
  mo.disconnect();
});

// ─── 2. IntersectionObserver — LAZY IMAGES ───────────────────

function lazyLoadImages(root = document) {
  const imgs = root.querySelectorAll("img[data-src]");
  if (!supports("IntersectionObserver")) {
    imgs.forEach((img) => (img.src = img.dataset.src)); // graceful fallback: load all
    return "fallback: loaded all eagerly";
  }
  const io = new IntersectionObserver(
    (entries, observer) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.src = entry.target.dataset.src;
        observer.unobserve(entry.target); // load once
      }
    },
    { rootMargin: "300px 0px" } // start before it scrolls into view
  );
  imgs.forEach((img) => io.observe(img));
  return `observing ${imgs.length} images`;
}
app.insertAdjacentHTML("beforeend", `<img data-src="/img/a.webp" alt="A"><img data-src="/img/b.webp" alt="B">`);
console.log(lazyLoadImages(app));
// Output (browser): observing 2 images   |  (jsdom): fallback: loaded all eagerly
// Today, simple cases can use native <img loading="lazy">.

// ─── 3. IntersectionObserver — INFINITE SCROLL ───────────────

function infiniteScroll(list, loadMore) {
  const sentinel = document.createElement("li");
  sentinel.setAttribute("aria-hidden", "true");
  list.append(sentinel);
  if (!supports("IntersectionObserver")) return () => {};
  let loading = false;
  const io = new IntersectionObserver(async ([entry]) => {
    if (!entry.isIntersecting || loading) return;
    loading = true;
    const items = await loadMore();
    sentinel.before(...items);
    loading = false;
    if (!items.length) io.disconnect(); // no more pages
  });
  io.observe(sentinel);
  return () => io.disconnect(); // cleanup
}
const feed = document.createElement("ul");
app.append(feed);
let page = 0;
const stop = infiniteScroll(feed, async () =>
  page++ < 3 ? Array.from({ length: 5 }, (_, i) => Object.assign(document.createElement("li"), { textContent: `post ${page}-${i}` })) : []
);

// ─── 4. ResizeObserver — CONTAINER-AWARE COMPONENTS ──────────

const card = document.createElement("div");
app.append(card);
if (supports("ResizeObserver")) {
  const ro = new ResizeObserver(([entry]) => {
    const width = entry.contentBoxSize?.[0]?.inlineSize ?? entry.contentRect.width;
    card.dataset.layout = width < 400 ? "compact" : "wide"; // style via [data-layout="compact"]
  });
  ro.observe(card);
  setTimeout(() => ro.disconnect(), 1000);
  console.log("ResizeObserver attached");
} else {
  console.log("ResizeObserver not supported here"); // (jsdom) — CSS container queries are the no-JS alternative
}

// ─── 5. PerformanceObserver — LONG TASKS & PAINTS ────────────

if (supports("PerformanceObserver") && PerformanceObserver.supportedEntryTypes?.includes("longtask")) {
  new PerformanceObserver((list) => {
    for (const e of list.getEntries()) console.warn(`long task: ${Math.round(e.duration)}ms (blocks input!)`);
  }).observe({ type: "longtask", buffered: true });
}

// ─── 6. CLEANUP PATTERN (React) — reference ──────────────────

/*
   useEffect(() => {
     const el = ref.current;
     const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), { threshold: 0.5 });
     io.observe(el);
     return () => io.disconnect();          // ALWAYS clean up
   }, []);
*/
setTimeout(stop, 1000);
