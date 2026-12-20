/*
 * ============================================================
 *  CH 10 - Core Web Vitals & Frontend Performance
 * ============================================================
 *
 *  THEORY:
 *  -------
 *  Core Web Vitals are Google's user-centric performance metrics (they
 *  also affect search ranking). Measured at the 75th percentile of
 *  real-user visits:
 *
 *  ┌──────┬──────────────────────────────┬────────┬───────────┬────────┐
 *  │ Metric│ Measures                    │ Good   │ Needs work│ Poor   │
 *  ├──────┼──────────────────────────────┼────────┼───────────┼────────┤
 *  │ LCP  │ Largest Contentful Paint —   │ ≤2.5s  │ ≤4s       │ >4s    │
 *  │      │ LOADING (hero image/text)    │        │           │        │
 *  │ INP  │ Interaction to Next Paint —  │ ≤200ms │ ≤500ms    │ >500ms │
 *  │      │ RESPONSIVENESS (all clicks/  │        │           │        │
 *  │      │ taps/keys; replaced FID 2024)│        │           │        │
 *  │ CLS  │ Cumulative Layout Shift —    │ ≤0.1   │ ≤0.25     │ >0.25  │
 *  │      │ VISUAL STABILITY             │        │           │        │
 *  └──────┴──────────────────────────────┴────────┴───────────┴────────┘
 *  Supporting metrics: TTFB (server response), FCP (first content).
 *
 *  FIXES BY METRIC:
 *   LCP → fast TTFB (CDN, caching, SSR/SSG), preload/fetchpriority hero
 *         image, modern formats (AVIF/WebP), no render-blocking JS/CSS
 *   INP → less JS on the main thread, split long tasks, debounce input
 *         handlers, web workers, avoid huge re-renders (memo/virtualise)
 *   CLS → width/height (or aspect-ratio) on images/videos/ads, reserve
 *         space for late content, font-display: optional/swap + size-adjust
 *
 *  BUNDLE PERFORMANCE:
 *   code-splitting (dynamic import), tree-shaking, compression (brotli),
 *   remove unused deps, analyse bundles (vite-bundle-visualizer,
 *   @next/bundle-analyzer), cache with hashed filenames.
 *
 *  KEY POINTS:
 *  -----------
 *  - LAB data (Lighthouse) ≠ FIELD data (real users, CrUX). Optimise
 *    for field data; use the `web-vitals` library to collect it.
 *  - Measure → change one thing → measure again.
 * ============================================================
 */

// ─── 1. RATING HELPER (thresholds from the table) ────────────

const THRESHOLDS = { LCP: [2500, 4000], INP: [200, 500], CLS: [0.1, 0.25], FCP: [1800, 3000], TTFB: [800, 1800] };
const rate = (name, value) => {
  const [good, poor] = THRESHOLDS[name];
  return value <= good ? "good" : value <= poor ? "needs-improvement" : "poor";
};
console.log(rate("LCP", 2100), rate("INP", 350), rate("CLS", 0.31)); // Output: good needs-improvement poor

// ─── 2. COLLECTING VITALS WITH PerformanceObserver ───────────

const vitals = {};
function observe(type, cb, opts = {}) {
  if (!PerformanceObserver?.supportedEntryTypes?.includes(type)) return false;
  new PerformanceObserver((list) => list.getEntries().forEach(cb)).observe({ type, buffered: true, ...opts });
  return true;
}
const hasPO = typeof PerformanceObserver !== "undefined";

if (hasPO) {
  // LCP: the LAST candidate before user input is the final value
  observe("largest-contentful-paint", (e) => (vitals.LCP = Math.round(e.startTime)));

  // CLS: sum of layout-shift scores not caused by recent user input (simplified — real CLS uses session windows)
  let cls = 0;
  observe("layout-shift", (e) => {
    if (!e.hadRecentInput) vitals.CLS = +(cls += e.value).toFixed(3);
  });

  // INP (approximation): the slowest interaction's total latency
  observe(
    "event",
    (e) => {
      if (e.interactionId) vitals.INP = Math.max(vitals.INP ?? 0, Math.round(e.duration));
    },
    { durationThreshold: 16 }
  );
}

// Send when the page is hidden (the only reliable "end of visit")
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "hidden" && Object.keys(vitals).length) {
    navigator.sendBeacon?.("/analytics/vitals", JSON.stringify({ ...vitals, url: location.pathname }));
  }
});
console.log("PerformanceObserver available:", hasPO); // Output: true in browsers

/*
   Production-grade alternative:
   import { onLCP, onINP, onCLS } from "web-vitals";
   onLCP(send); onINP(send); onCLS(send);
*/

// ─── 3. PREVENTING CLS ───────────────────────────────────────

const app = document.getElementById("app");
app.insertAdjacentHTML(
  "beforeend",
  `
  <!-- ❌ no dimensions: content jumps when the image loads -->
  <img src="/banner.jpg" alt="banner">
  <!-- ✅ reserve space with width/height (browser derives aspect-ratio) -->
  <img src="/banner.jpg" alt="banner" width="1200" height="400" style="max-width:100%;height:auto">
  <!-- ✅ placeholder for late content (ads, embeds, cookie banners) -->
  <div class="ad-slot" style="min-height:250px"></div>
`
);
const imgs = app.querySelectorAll("img");
console.log([...imgs].map((i) => (i.hasAttribute("width") && i.hasAttribute("height") ? "stable" : "will shift")));
// Output: [ 'will shift', 'stable' ]

// ─── 4. IMPROVING INP — YIELD INSIDE HANDLERS ────────────────

const button = document.createElement("button");
button.textContent = "Filter 50k rows";
app.append(button);
button.addEventListener("click", async () => {
  button.textContent = "Filtering…"; // 1) give IMMEDIATE visual feedback
  await new Promise((r) => setTimeout(r, 0)); // 2) yield so the browser paints it (next paint happens fast → good INP)
  const rows = Array.from({ length: 50_000 }, (_, i) => i).filter((n) => n % 7 === 0); // 3) then the heavy work
  button.textContent = `Found ${rows.length}`;
  console.log(button.textContent); // Output: Found 7143
});
button.click();

// ─── 5. CODE SPLITTING / LAZY LOADING (reference) ────────────

/*
   // Load heavy code only when needed
   chartButton.addEventListener("click", async () => {
     const { renderChart } = await import("./chart.js");   // separate chunk
     renderChart(el, data);
   });

   // Prefetch on hover/intent
   link.addEventListener("pointerenter", () => import("./settings-page.js"), { once: true });

   // React / Next.js
   const Editor = React.lazy(() => import("./Editor"));
   const Map = dynamic(() => import("./Map"), { ssr: false, loading: () => <Skeleton /> });
*/

// ─── 6. PERFORMANCE BUDGET CHECK ─────────────────────────────

const budget = { "js-kb": 170, "css-kb": 50, "lcp-ms": 2500, "requests": 50 };
const actual = { "js-kb": 240, "css-kb": 32, "lcp-ms": 2300, "requests": 41 };
const overBudget = Object.keys(budget).filter((k) => actual[k] > budget[k]);
console.log("over budget:", overBudget); // Output: over budget: [ 'js-kb' ]
// Enforce in CI: Lighthouse CI assertions, bundlesize / size-limit.

// ─── 7. RESOURCE TIMING — FIND SLOW ASSETS ───────────────────

const slowest = (performance.getEntriesByType?.("resource") ?? [])
  .map((r) => ({ name: r.name.split("/").pop(), ms: Math.round(r.duration), kb: Math.round((r.transferSize ?? 0) / 1024) }))
  .sort((a, b) => b.ms - a.ms)
  .slice(0, 5);
console.log("slowest resources:", slowest.length ? slowest : "(none recorded yet)");
