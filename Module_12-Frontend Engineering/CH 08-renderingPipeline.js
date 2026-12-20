/*
 * ============================================================
 *  CH 08 - How Browsers Render: The Critical Rendering Path
 * ============================================================
 *
 *  THEORY:
 *  -------
 *  From URL to pixels:
 *
 *   HTML bytes ─► DOM tree ─┐
 *                           ├─► Render tree ─► LAYOUT ─► PAINT ─► COMPOSITE
 *   CSS bytes  ─► CSSOM ────┘   (visible nodes   (geometry:  (pixels    (layers →
 *                                + styles)        x,y,w,h)    per layer)  screen, GPU)
 *
 *  WHAT A CHANGE COSTS (each frame has ~16.7ms at 60Hz):
 *  ┌─────────────────────────────────┬───────────────────────────────────┐
 *  │ Change                          │ Pipeline work triggered           │
 *  ├─────────────────────────────────┼───────────────────────────────────┤
 *  │ width, height, top, font-size,  │ Layout → Paint → Composite (💸💸💸)│
 *  │ adding/removing DOM nodes       │  ("reflow")                       │
 *  │ color, background, box-shadow   │ Paint → Composite (💸💸)           │
 *  │ transform, opacity              │ Composite only (💸) — GPU friendly │
 *  └─────────────────────────────────┴───────────────────────────────────┘
 *
 *  RENDER-BLOCKING RESOURCES:
 *   - CSS in <head> blocks rendering (needed to avoid unstyled flashes).
 *   - <script> without defer/async blocks HTML PARSING.
 *  ┌──────────────────┬───────────────────────┬──────────────────────────┐
 *  │ <script>         │ blocks parsing        │ executes immediately     │
 *  │ <script async>   │ downloads in parallel │ runs ASAP (order random) │
 *  │ <script defer>   │ downloads in parallel │ runs after parsing, in   │
 *  │                  │                       │ order (best default)     │
 *  │ type="module"    │ deferred by default   │                          │
 *  └──────────────────┴───────────────────────┴──────────────────────────┘
 *
 *  KEY POINTS:
 *  -----------
 *  - Animate with transform/opacity, not top/left/width.
 *  - `will-change: transform` promotes an element to its own layer (use sparingly).
 *  - DOMContentLoaded = DOM parsed; load = all images/styles/iframes done.
 *  - Preload critical assets: <link rel="preload" as="font" crossorigin>,
 *    preconnect to API/CDN origins, fetchpriority="high" for the hero image.
 *  - `content-visibility: auto` skips rendering off-screen sections.
 * ============================================================
 */

// ─── 1. PAGE LIFECYCLE EVENTS ────────────────────────────────

console.log("readyState now:", document.readyState); // Output: loading | interactive | complete
document.addEventListener("DOMContentLoaded", () => console.log("DOMContentLoaded: DOM is ready"));
window.addEventListener("load", () => console.log("load: images, CSS, iframes finished"));
document.addEventListener("visibilitychange", () => {
  // pause videos/polling when the tab is hidden; flush analytics
  console.log("visibility:", document.visibilityState);
});
window.addEventListener("pagehide", () => {
  /* last reliable moment to save state (prefer over beforeunload / unload) */
});

// ─── 2. WHICH PROPERTIES TRIGGER WHAT? ───────────────────────

const costOf = {
  layout: ["width", "height", "padding", "margin", "top", "left", "font-size", "display", "position"],
  paint: ["color", "background-color", "box-shadow", "border-radius", "visibility", "outline"],
  composite: ["transform", "opacity", "filter (often)"],
};
const classify = (prop) => Object.keys(costOf).find((k) => costOf[k].includes(prop)) ?? "unknown";
console.log(["left", "transform", "background-color", "opacity"].map((p) => `${p}: ${classify(p)}`));
// Output: [ 'left: layout', 'transform: composite', 'background-color: paint', 'opacity: composite' ]

// ─── 3. ANIMATE CHEAPLY (compositor-only) ────────────────────

const app = document.getElementById("app");
const ball = document.createElement("div");
ball.style.cssText = "width:40px;height:40px;border-radius:50%;background:#e6ff00;";
app.append(ball);

// ❌ ball.style.left = x + "px";   (layout every frame)
// ✅ GPU-friendly, also respects reduced-motion users:
const prefersReduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
if (ball.animate && !prefersReduced) {
  ball.animate(
    [{ transform: "translateX(0)" }, { transform: "translateX(200px)" }],
    { duration: 800, iterations: 2, direction: "alternate", easing: "ease-in-out" }
  );
  console.log("animating with transform via the Web Animations API");
} else {
  console.log("animation skipped (reduced motion or no WAAPI support)");
}

// ─── 4. MEASURING PAINT TIMINGS ──────────────────────────────

const paints = performance.getEntriesByType?.("paint") ?? [];
for (const p of paints) console.log(`${p.name}: ${Math.round(p.startTime)}ms`); // first-paint, first-contentful-paint
const nav = performance.getEntriesByType?.("navigation")?.[0];
if (nav) {
  console.log({
    ttfb: Math.round(nav.responseStart - nav.requestStart),
    domContentLoaded: Math.round(nav.domContentLoadedEventEnd),
    load: Math.round(nav.loadEventEnd),
  });
}

// ─── 5. OPTIMISED HTML HEAD (reference) ──────────────────────

/*
   <head>
     <meta charset="utf-8">
     <meta name="viewport" content="width=device-width, initial-scale=1">
     <link rel="preconnect" href="https://api.example.com">
     <link rel="preload" href="/fonts/Inter.woff2" as="font" type="font/woff2" crossorigin>
     <style>/* small CRITICAL above-the-fold CSS inlined *\/</style>
     <link rel="stylesheet" href="/app.css">
     <script src="/app.js" defer></script>            <!-- never block parsing -->
     <script src="https://analytics.example/a.js" async></script>
   </head>
   <body>
     <img src="hero.avif" fetchpriority="high" width="1200" height="600" alt="...">  <!-- LCP image -->
     <img src="below-fold.webp" loading="lazy" decoding="async" width="400" height="300" alt="...">
     <section style="content-visibility:auto; contain-intrinsic-size: 800px">…long list…</section>
   </body>
*/

// ─── 6. LAYERS & will-change (reference) ─────────────────────

/*
   .drawer { transform: translateX(-100%); transition: transform .3s; will-change: transform; }
   .drawer.open { transform: translateX(0); }
   DevTools → Rendering → "Paint flashing" & "Layer borders" to SEE repaints/layers.
   Too many layers waste GPU memory — remove will-change after the animation.
*/
