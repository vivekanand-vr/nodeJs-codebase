/*
 * ============================================================
 *  CH 02 - Events: Propagation, Delegation & Listener Options
 * ============================================================
 *
 *  THEORY:
 *  -------
 *  When you click a nested element, the event travels in 3 PHASES:
 *
 *          window
 *            │  ▲
 *  1 CAPTURE │  │ 3 BUBBLE
 *            ▼  │
 *          <ul>
 *            │  ▲
 *            ▼  │
 *          <li>  ← 2 TARGET phase
 *
 *  Listeners run in the bubble phase by default; pass { capture: true }
 *  to run during capture.
 *
 *  KEY METHODS & PROPERTIES:
 *  ┌──────────────────────────────┬──────────────────────────────────────┐
 *  │ event.target                 │ element that was actually clicked    │
 *  │ event.currentTarget          │ element whose listener is running    │
 *  │ event.stopPropagation()      │ stop travelling to other elements    │
 *  │ event.stopImmediatePropagation() │ also skip other listeners on THIS │
 *  │ event.preventDefault()       │ cancel the BROWSER default (submit,  │
 *  │                              │ link navigation, checkbox toggle)    │
 *  │ { once: true }               │ auto-remove after first call         │
 *  │ { passive: true }            │ promise not to preventDefault →      │
 *  │                              │ smooth scrolling (touch/wheel)       │
 *  │ { signal }                   │ remove via AbortController           │
 *  └──────────────────────────────┴──────────────────────────────────────┘
 *
 *  EVENT DELEGATION:
 *   Attach ONE listener to a parent and use event.target.closest(...)
 *   to find which child was clicked. Works for elements added LATER and
 *   uses far less memory than 1,000 listeners.
 *
 *  KEY POINTS:
 *  -----------
 *  - preventDefault ≠ stopPropagation (they solve different problems).
 *  - Some events don't bubble (focus/blur → use focusin/focusout; mouseenter).
 *  - Remove listeners you add to long-lived targets (window, document).
 * ============================================================
 */

const app = document.getElementById("app");
app.innerHTML = `
  <section id="outer">
    <ul id="list">
      <li data-id="1"><button class="del">Delete 1</button> Item 1</li>
      <li data-id="2"><button class="del">Delete 2</button> Item 2</li>
    </ul>
    <form id="form"><input name="q" value="hello"><button>Search</button></form>
    <a id="link" href="/somewhere">Link</a>
  </section>`;

const outer = document.getElementById("outer");
const list = document.getElementById("list");
const firstBtn = list.querySelector("button");
const click = (el) => el.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }));

// ─── 1. CAPTURE → TARGET → BUBBLE ORDER ──────────────────────

const order = [];
outer.addEventListener("click", () => order.push("outer capture"), { capture: true });
list.addEventListener("click", () => order.push("list capture"), { capture: true });
firstBtn.addEventListener("click", () => order.push("button (target)"));
list.addEventListener("click", () => order.push("list bubble"));
outer.addEventListener("click", () => order.push("outer bubble"));
click(firstBtn);
console.log(order.join(" → "));
// Output: outer capture → list capture → button (target) → list bubble → outer bubble

// ─── 2. target vs currentTarget ──────────────────────────────

list.addEventListener("click", function handler(e) {
  console.log("target:", e.target.tagName, "| currentTarget:", e.currentTarget.id, "| this:", this.id);
  list.removeEventListener("click", handler);
});
click(firstBtn); // Output: target: BUTTON | currentTarget: list | this: list

// ─── 3. stopPropagation ──────────────────────────────────────

const stopped = [];
const stopper = (e) => {
  stopped.push("button stops it");
  e.stopPropagation();
};
const secondBtn = list.querySelectorAll("button")[1];
secondBtn.addEventListener("click", stopper);
document.body.addEventListener("click", () => stopped.push("body (never)"), { once: true });
click(secondBtn);
console.log(stopped); // Output: [ 'button stops it' ]
secondBtn.removeEventListener("click", stopper);

// ─── 4. preventDefault — CANCEL BROWSER BEHAVIOUR ────────────

const form = document.getElementById("form");
form.addEventListener("submit", (e) => {
  e.preventDefault(); // stay on the page (SPA) and handle it with JS
  const data = Object.fromEntries(new FormData(form));
  console.log("submitted via JS:", data); // Output: submitted via JS: { q: 'hello' }
});
form.requestSubmit();

const link = document.getElementById("link");
link.addEventListener("click", (e) => e.preventDefault());
const notCancelled = link.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }));
console.log("navigation allowed?", notCancelled); // Output: navigation allowed? false

// ─── 5. EVENT DELEGATION ─────────────────────────────────────

const delegated = document.createElement("ul");
delegated.id = "todos";
app.append(delegated);
const removed = [];
delegated.addEventListener("click", (e) => {
  const btn = e.target.closest("button.remove");
  if (!btn || !delegated.contains(btn)) return; // click wasn't on a remove button
  const li = btn.closest("li");
  removed.push(li.dataset.id);
  li.remove();
});
// Items added AFTER the listener still work:
for (let i = 1; i <= 3; i++) {
  delegated.insertAdjacentHTML("beforeend", `<li data-id="t${i}">Todo ${i} <button class="remove"><span>✕</span></button></li>`);
}
click(delegated.querySelector('[data-id="t2"] span')); // click the INNER span — closest() finds the button
console.log(removed, delegated.children.length); // Output: [ 't2' ] 2

// ─── 6. LISTENER OPTIONS: once, passive, signal ──────────────

let onceCount = 0;
outer.addEventListener("mouseover", () => onceCount++, { once: true });
outer.dispatchEvent(new MouseEvent("mouseover", { bubbles: true }));
outer.dispatchEvent(new MouseEvent("mouseover", { bubbles: true }));
console.log("once listener ran:", onceCount); // Output: once listener ran: 1

// passive: the browser can scroll immediately without waiting for your JS
window.addEventListener("wheel", () => {}, { passive: true });

// AbortController removes MANY listeners at once (great for component cleanup)
const controller = new AbortController();
let resizeCalls = 0;
window.addEventListener("resize", () => resizeCalls++, { signal: controller.signal });
window.addEventListener("keydown", () => {}, { signal: controller.signal });
window.dispatchEvent(new Event("resize"));
controller.abort();                          // both listeners removed
window.dispatchEvent(new Event("resize"));
console.log("resize handled:", resizeCalls); // Output: resize handled: 1

// ─── 7. stopImmediatePropagation ─────────────────────────────

const btn3 = document.createElement("button");
const calls = [];
btn3.addEventListener("click", (e) => { calls.push("first"); e.stopImmediatePropagation(); });
btn3.addEventListener("click", () => calls.push("second (skipped)"));
click(btn3);
console.log(calls); // Output: [ 'first' ]

// ─── 8. KEYBOARD EVENTS ──────────────────────────────────────

document.addEventListener("keydown", function shortcut(e) {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
    e.preventDefault();
    console.log("open command palette"); // Output: open command palette
    document.removeEventListener("keydown", shortcut);
  }
});
document.dispatchEvent(new KeyboardEvent("keydown", { key: "k", ctrlKey: true, cancelable: true }));

// ─── 9. NON-BUBBLING EVENTS: focus vs focusin ────────────────

const focusLog = [];
form.addEventListener("focus", () => focusLog.push("focus on form (won't fire)"));
form.addEventListener("focusin", (e) => focusLog.push(`focusin from ${e.target.name}`));
form.querySelector("input").focus();
console.log(focusLog); // Output: [ 'focusin from q' ]

// ─── 10. REACT NOTE ──────────────────────────────────────────

/*
   React attaches ONE listener per event type at the root container and
   dispatches to your onClick handlers itself — delegation under the hood.
   e.stopPropagation() in React stops propagation through React's tree;
   native listeners on document may still see the event.
*/
