/*
 * ============================================================
 *  CH 01 - The DOM: Selecting, Creating, Updating & Removing
 * ============================================================
 *
 *  Run in a browser: open playground.html (see the comment inside it),
 *  or paste into DevTools on any page that has <div id="app"></div>.
 *
 *  THEORY:
 *  -------
 *  The DOM (Document Object Model) is the browser's live TREE of objects
 *  built from your HTML. JavaScript reads and changes this tree; the
 *  browser re-renders the affected parts.
 *
 *    document
 *     └─ html
 *         ├─ head
 *         └─ body
 *             └─ div#app            ← Element node
 *                 └─ "Hello"        ← Text node
 *
 *  SELECTING:
 *  ┌──────────────────────────────────┬─────────────────────────────────┐
 *  │ getElementById("id")             │ fastest, single element         │
 *  │ querySelector(css)               │ first match (any CSS selector)  │
 *  │ querySelectorAll(css)            │ STATIC NodeList (forEach works) │
 *  │ getElementsByClassName / TagName │ LIVE HTMLCollection (updates!)  │
 *  │ el.closest(css)                  │ nearest ancestor (incl. self)   │
 *  └──────────────────────────────────┴─────────────────────────────────┘
 *
 *  KEY POINTS:
 *  -----------
 *  - textContent is safe for user data; innerHTML PARSES HTML → XSS risk.
 *  - Batch DOM writes (DocumentFragment, replaceChildren) to avoid
 *    repeated reflows (see CH 09).
 *  - Attributes (HTML) vs properties (JS objects): input.value is the
 *    CURRENT value, getAttribute("value") is the INITIAL one.
 *  - classList for classes, dataset for data-* attributes, style for
 *    inline styles (prefer toggling classes).
 * ============================================================
 */

const app = document.getElementById("app");

// ─── 1. CREATING ELEMENTS ────────────────────────────────────

const card = document.createElement("article");
card.className = "card";
card.id = "profile-card";
const title = document.createElement("h3");
title.textContent = "Ada Lovelace";
const bio = document.createElement("p");
bio.textContent = "First programmer.";
card.append(title, bio);          // append accepts multiple nodes & strings
app.append(card);
console.log(app.children.length, card.outerHTML.startsWith("<article")); // Output: 1 true

// ─── 2. SELECTING ────────────────────────────────────────────

console.log(document.querySelector("#profile-card h3").textContent); // Output: Ada Lovelace
console.log(document.querySelectorAll("#app p").length);              // Output: 1

// LIVE vs STATIC collections
const live = app.getElementsByTagName("p");
const staticList = app.querySelectorAll("p");
card.append(Object.assign(document.createElement("p"), { textContent: "Wrote the first algorithm." }));
console.log(live.length, staticList.length); // Output: 2 1

// ─── 3. textContent vs innerHTML (SECURITY!) ─────────────────

const userInput = `<img src=x onerror="alert('xss')">`;
const safe = document.createElement("p");
safe.textContent = userInput;                 // rendered as plain text
console.log(safe.innerHTML.startsWith("&lt;img")); // Output: true
// unsafe.innerHTML = userInput;              // ❌ would execute the onerror handler

// ─── 4. ATTRIBUTES vs PROPERTIES ─────────────────────────────

const input = document.createElement("input");
input.setAttribute("value", "initial");
input.value = "typed by user";
console.log(input.getAttribute("value"), "|", input.value); // Output: initial | typed by user

const link = document.createElement("a");
link.setAttribute("href", "/docs");
console.log(link.getAttribute("href"), link.href); // Output: /docs https://app.example.com/docs (absolute in the property)

// ─── 5. CLASSES, DATASET, STYLES ─────────────────────────────

card.classList.add("highlight", "rounded");
card.classList.toggle("rounded");             // remove if present
card.classList.toggle("active", true);        // force on
console.log([...card.classList]);             // Output: [ 'card', 'highlight', 'active' ]

card.dataset.userId = "42";                   // → data-user-id="42"
console.log(card.getAttribute("data-user-id"), card.dataset.userId); // Output: 42 42

card.style.setProperty("--accent", "#e6ff00"); // CSS custom property
card.style.borderLeft = "4px solid var(--accent)";
console.log(card.style.borderLeft.includes("4px")); // Output: true

// ─── 6. INSERTING IN SPECIFIC PLACES ─────────────────────────

const badge = document.createElement("span");
badge.textContent = "⭐";
title.prepend(badge);                         // first child
title.insertAdjacentText("beforeend", " (1815–1852)");
card.insertAdjacentHTML("afterbegin", "<small>Featured</small>"); // OK for TRUSTED static HTML only
console.log(title.textContent);               // Output: ⭐Ada Lovelace (1815–1852)
console.log(card.firstElementChild.tagName);  // Output: SMALL

// ─── 7. TRAVERSAL ────────────────────────────────────────────

console.log(bio.parentElement === card);                 // Output: true
console.log(bio.previousElementSibling.tagName);         // Output: H3
console.log(bio.closest("article").id);                  // Output: profile-card
console.log(card.contains(bio), app.contains(document.body)); // Output: true false

// ─── 8. BATCH RENDERING A LIST EFFICIENTLY ───────────────────

const users = Array.from({ length: 100 }, (_, i) => ({ id: i + 1, name: `User ${i + 1}` }));
const list = document.createElement("ul");
const fragment = document.createDocumentFragment(); // off-DOM container
for (const u of users) {
  const li = document.createElement("li");
  li.dataset.id = String(u.id);
  li.textContent = u.name;
  fragment.append(li);
}
list.append(fragment);                        // ONE insertion → one layout
app.append(list);
console.log(list.children.length);            // Output: 100

// <template> elements: reusable, inert markup
const tpl = document.createElement("template");
tpl.innerHTML = `<div class="row"><b class="name"></b> — <i class="role"></i></div>`;
const row = tpl.content.cloneNode(true);
row.querySelector(".name").textContent = "Grace";
row.querySelector(".role").textContent = "Admiral";
app.append(row);
console.log(app.querySelector(".row").textContent); // Output: Grace — Admiral

// ─── 9. UPDATING & REMOVING ──────────────────────────────────

list.querySelector('[data-id="1"]').textContent = "User 1 (edited)";
list.querySelector('[data-id="2"]').remove();
list.lastElementChild.replaceWith(Object.assign(document.createElement("li"), { textContent: "Replaced last" }));
console.log(list.children.length, list.firstElementChild.textContent, list.lastElementChild.textContent);
// Output: 99 User 1 (edited) Replaced last

list.replaceChildren();                       // fastest way to clear
console.log(list.children.length);            // Output: 0

// ─── 10. READING LAYOUT (geometry) ───────────────────────────

const rect = card.getBoundingClientRect();    // position/size relative to the viewport
console.log(typeof rect.width, typeof card.offsetHeight); // Output: number number
// (Values are 0 in non-visual environments like jsdom; real sizes in a browser.)

// ─── 11. A TINY RENDER FUNCTION (the idea behind frameworks) ───

function h(tag, props = {}, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k.startsWith("on")) el.addEventListener(k.slice(2).toLowerCase(), v);
    else if (k === "className") el.className = v;
    else el.setAttribute(k, v);
  }
  el.append(...children.flat().map((c) => (c instanceof Node ? c : document.createTextNode(String(c)))));
  return el;
}
const todoView = (todos) => h("ul", { className: "todos" }, todos.map((t) => h("li", { "data-done": t.done }, t.text)));
app.append(todoView([{ text: "Learn DOM", done: true }, { text: "Learn events", done: false }]));
console.log(app.querySelector(".todos").children[1].textContent); // Output: Learn events
