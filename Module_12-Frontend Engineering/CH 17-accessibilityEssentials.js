/*
 * ============================================================
 *  CH 17 - Accessibility (a11y) Essentials for JS Engineers
 * ============================================================
 *
 *  THEORY:
 *  -------
 *  ~1 in 6 people have a disability. Accessible UIs work with keyboards,
 *  screen readers, voice control, zoom and reduced motion — and they are
 *  usually better for everyone (and legally required in many places:
 *  WCAG 2.2 AA, ADA, European Accessibility Act).
 *
 *  THE RULES THAT MATTER MOST:
 *  ┌────┬────────────────────────────────────────────────────────────────┐
 *  │ 1  │ Use NATIVE elements: <button>, <a href>, <label>, <dialog>,    │
 *  │    │ <details>. They come with keyboard + screen-reader support.    │
 *  │ 2  │ Every input has a label; every image has alt ("" if decorative)│
 *  │ 3  │ Everything works with the KEYBOARD (Tab, Shift+Tab, Enter,     │
 *  │    │ Space, Esc, arrows) and focus is always VISIBLE.               │
 *  │ 4  │ Manage focus on route changes, modals, and deleted items.      │
 *  │ 5  │ Announce dynamic changes (aria-live) — toasts, errors, results.│
 *  │ 6  │ Colour contrast ≥ 4.5:1 for text (3:1 for large text/UI);      │
 *  │    │ never rely on colour alone.                                    │
 *  │ 7  │ Respect prefers-reduced-motion and prefers-color-scheme.       │
 *  └────┴────────────────────────────────────────────────────────────────┘
 *
 *  FIRST RULE OF ARIA: don't use ARIA if a native element does the job.
 *  "No ARIA is better than bad ARIA."
 *
 *  KEY POINTS:
 *  -----------
 *  - <div onclick> is NOT a button: not focusable, no Enter/Space, no role.
 *  - aria-expanded / aria-controls / aria-selected / aria-current describe
 *    STATE — keep them in sync with the UI.
 *  - Test: unplug the mouse; use a screen reader (VoiceOver, NVDA);
 *    run axe DevTools / Lighthouse; eslint-plugin-jsx-a11y in CI.
 * ============================================================
 */

const app = document.getElementById("app");

// ─── 1. A TINY AUDITOR (what axe checks, simplified) ─────────

function audit(root) {
  const issues = [];
  root.querySelectorAll("img:not([alt])").forEach((el) => issues.push(`img missing alt: ${el.getAttribute("src")}`));
  root.querySelectorAll("input, select, textarea").forEach((el) => {
    if (el.type === "hidden") return;
    const labelled = (el.id && root.querySelector(`label[for="${el.id}"]`)) || el.closest("label") || el.getAttribute("aria-label") || el.getAttribute("aria-labelledby");
    if (!labelled) issues.push(`unlabelled ${el.tagName.toLowerCase()}[name=${el.name}]`);
  });
  root.querySelectorAll("[onclick]:not(button):not(a)").forEach((el) => {
    if (!el.hasAttribute("role") || !el.hasAttribute("tabindex")) issues.push(`clickable <${el.tagName.toLowerCase()}> not keyboard accessible`);
  });
  root.querySelectorAll("button, a[href]").forEach((el) => {
    if (!el.textContent.trim() && !el.getAttribute("aria-label")) issues.push(`<${el.tagName.toLowerCase()}> has no accessible name`);
  });
  root.querySelectorAll("[tabindex]").forEach((el) => {
    if (Number(el.getAttribute("tabindex")) > 0) issues.push("positive tabindex breaks natural tab order");
  });
  return issues;
}

app.innerHTML = `
  <img src="/logo.svg">
  <input name="email" placeholder="Email">
  <div onclick="save()">Save</div>
  <button><svg></svg></button>
  <a href="/x" tabindex="3">Docs</a>`;
console.log(audit(app));
// Output: [
//   'img missing alt: /logo.svg',
//   'unlabelled input[name=email]',
//   'clickable <div> not keyboard accessible',
//   '<button> has no accessible name',
//   'positive tabindex breaks natural tab order'
// ]

app.innerHTML = `
  <img src="/logo.svg" alt="Learning Platform home">
  <label for="email">Email</label><input id="email" name="email" type="email" autocomplete="email">
  <button type="button">Save</button>
  <button type="button" aria-label="Close dialog"><svg aria-hidden="true"></svg></button>
  <a href="/x">Docs</a>`;
console.log(audit(app)); // Output: []

// ─── 2. ACCESSIBLE DISCLOSURE / ACCORDION ────────────────────

function disclosure(button, panel) {
  button.setAttribute("aria-expanded", "false");
  button.setAttribute("aria-controls", panel.id);
  panel.hidden = true;
  button.addEventListener("click", () => {
    const open = button.getAttribute("aria-expanded") === "true";
    button.setAttribute("aria-expanded", String(!open)); // screen readers announce "expanded/collapsed"
    panel.hidden = open;
  });
}
app.insertAdjacentHTML("beforeend", `<button id="faq-btn">What is a closure?</button><div id="faq-1">A function + its lexical scope.</div>`);
const faqBtn = document.getElementById("faq-btn");
disclosure(faqBtn, document.getElementById("faq-1"));
faqBtn.click();
console.log(faqBtn.getAttribute("aria-expanded"), document.getElementById("faq-1").hidden); // Output: true false
// (Native alternative: <details><summary>What is a closure?</summary>…</details>)

// ─── 3. ROVING TABINDEX FOR TABS (arrow-key navigation) ──────

function tabs(tablist) {
  const tabEls = [...tablist.querySelectorAll('[role="tab"]')];
  const select = (tab) => {
    tabEls.forEach((t) => {
      const selected = t === tab;
      t.setAttribute("aria-selected", String(selected));
      t.tabIndex = selected ? 0 : -1; // only ONE tab in the Tab order
      document.getElementById(t.getAttribute("aria-controls")).hidden = !selected;
    });
    tab.focus();
  };
  tablist.addEventListener("keydown", (e) => {
    const i = tabEls.indexOf(document.activeElement);
    const next = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: tabEls.length - 1 }[e.key];
    if (next === undefined) return;
    e.preventDefault();
    select(tabEls[(next + tabEls.length) % tabEls.length]);
  });
  tablist.addEventListener("click", (e) => e.target.closest('[role="tab"]') && select(e.target.closest('[role="tab"]')));
  select(tabEls[0]);
}
app.insertAdjacentHTML(
  "beforeend",
  `<div role="tablist" aria-label="Lesson views">
     <button role="tab" id="t1" aria-controls="p1">Theory</button>
     <button role="tab" id="t2" aria-controls="p2">Code</button>
     <button role="tab" id="t3" aria-controls="p3">Challenge</button>
   </div>
   <div role="tabpanel" id="p1" aria-labelledby="t1">…</div>
   <div role="tabpanel" id="p2" aria-labelledby="t2">…</div>
   <div role="tabpanel" id="p3" aria-labelledby="t3">…</div>`
);
const tablist = app.querySelector('[role="tablist"]');
tabs(tablist);
const press = (key) => document.activeElement.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true }));
press("ArrowLeft"); // wraps to the last tab
console.log(document.activeElement.textContent, document.getElementById("p3").hidden); // Output: Challenge false
press("ArrowRight");
console.log(document.activeElement.textContent); // Output: Theory

// ─── 4. MODAL FOCUS MANAGEMENT ───────────────────────────────

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select, textarea, [tabindex]:not([tabindex="-1"])';
function openModal(modal, opener) {
  modal.hidden = false;
  modal.setAttribute("role", "dialog");
  modal.setAttribute("aria-modal", "true");
  const focusables = () => [...modal.querySelectorAll(FOCUSABLE)];
  focusables()[0]?.focus(); // 1) move focus INTO the dialog
  const onKey = (e) => {
    if (e.key === "Escape") close(); // 2) Esc closes
    if (e.key !== "Tab") return;
    const els = focusables(); // 3) trap focus inside
    const first = els[0], last = els.at(-1);
    if (e.shiftKey && document.activeElement === first) (e.preventDefault(), last.focus());
    else if (!e.shiftKey && document.activeElement === last) (e.preventDefault(), first.focus());
  };
  function close() {
    modal.hidden = true;
    modal.removeEventListener("keydown", onKey);
    opener.focus(); // 4) RETURN focus to what opened it
  }
  modal.addEventListener("keydown", onKey);
  return close;
}
app.insertAdjacentHTML(
  "beforeend",
  `<button id="open">Delete account</button>
   <div id="confirm" hidden aria-labelledby="confirm-title">
     <h2 id="confirm-title">Are you sure?</h2>
     <button id="cancel">Cancel</button><button id="ok">Delete</button>
   </div>`
);
const opener = document.getElementById("open");
const modal = document.getElementById("confirm");
opener.focus();
openModal(modal, opener);
console.log("focus in modal:", document.activeElement.id); // Output: focus in modal: cancel
document.getElementById("ok").focus();
document.activeElement.dispatchEvent(new KeyboardEvent("keydown", { key: "Tab", bubbles: true, cancelable: true }));
console.log("Tab on last wraps to:", document.activeElement.id); // Output: Tab on last wraps to: cancel
document.activeElement.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
console.log("after Esc focus back on:", document.activeElement.id, "| hidden:", modal.hidden); // Output: after Esc focus back on: open | hidden: true
// Modern native option: <dialog> + dialog.showModal() gives trapping, Esc and inert background for free.

// ─── 5. LIVE REGIONS — ANNOUNCE DYNAMIC UPDATES ──────────────

const live = document.createElement("div");
live.setAttribute("aria-live", "polite"); // "assertive" for urgent errors (role="alert")
live.className = "sr-only"; // visually hidden but read aloud
app.append(live);
function announce(message) {
  live.textContent = ""; // clear first so repeated messages are re-announced
  setTimeout(() => (live.textContent = message), 50);
}
announce("3 results found");
setTimeout(() => console.log("live region says:", live.textContent), 100); // Output: live region says: 3 results found
/*  .sr-only { position:absolute; width:1px; height:1px; padding:0; margin:-1px;
              overflow:hidden; clip:rect(0,0,0,0); white-space:nowrap; border:0; } */

// ─── 6. COLOUR CONTRAST (WCAG formula) ───────────────────────

function luminance(hex) {
  const [r, g, b] = hex.match(/\w\w/g).map((c) => {
    const v = parseInt(c, 16) / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function contrast(fg, bg) {
  const [l1, l2] = [luminance(fg), luminance(bg)].sort((a, b) => b - a);
  return Math.round(((l1 + 0.05) / (l2 + 0.05)) * 100) / 100;
}
const check = (fg, bg) => {
  const ratio = contrast(fg, bg);
  return `${fg} on ${bg}: ${ratio}:1 ${ratio >= 4.5 ? "✅ AA" : "❌ fails AA"}`;
};
console.log(check("#e6ff00", "#0a0a0a")); // Output: #e6ff00 on #0a0a0a: 17.6:1 ✅ AA   (neon yellow on dark — great)
console.log(check("#e6ff00", "#ffffff")); // Output: #e6ff00 on #ffffff: 1.12:1 ❌ fails AA  (neon on white — use a darker accent in light mode!)
console.log(check("#5c6b00", "#ffffff")); // Output: #5c6b00 on #ffffff: 5.9:1 ✅ AA

// ─── 7. SKIP LINK & ROUTE-CHANGE FOCUS (SPAs) ────────────────

/*
   <a href="#main" class="skip-link">Skip to content</a>   ← first focusable element on the page
   <main id="main" tabindex="-1">…</main>

   // After client-side navigation, move focus & announce the new page:
   router.afterEach((to) => {
     document.title = `${to.title} · Learning Platform`;
     document.querySelector("main h1")?.focus();   // h1 with tabindex="-1"
   });
*/

// ─── 8. REDUCED MOTION ───────────────────────────────────────

const reduceMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches ?? false;
console.log("animations:", reduceMotion ? "minimal" : "full"); // Output: animations: full (unless the OS setting is on)
/*  @media (prefers-reduced-motion: reduce) {
      *, *::before, *::after { animation-duration: .01ms !important; transition-duration: .01ms !important; }
    } */
