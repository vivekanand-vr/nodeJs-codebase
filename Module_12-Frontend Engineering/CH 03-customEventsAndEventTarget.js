/*
 * ============================================================
 *  CH 03 - Custom Events & EventTarget (Decoupled UI Components)
 * ============================================================
 *
 *  THEORY:
 *  -------
 *  Besides built-in events (click, input), you can create your OWN:
 *    new CustomEvent("cart:add", { detail: {...}, bubbles: true, composed: true })
 *    element.dispatchEvent(event)
 *
 *  EventTarget is the browser's built-in "event emitter" class — the
 *  same one DOM nodes inherit from. Extend it for non-DOM objects
 *  (stores, services) to get addEventListener/dispatchEvent for free.
 *
 *  ┌──────────────────────┬────────────────────────────────────────────┐
 *  │ detail               │ your payload (any data)                    │
 *  │ bubbles              │ travel up through ancestors                │
 *  │ cancelable           │ listeners may call preventDefault()        │
 *  │ composed             │ cross Shadow DOM boundaries (web comps.)   │
 *  │ dispatchEvent(e)     │ returns false if cancelled                 │
 *  └──────────────────────┴────────────────────────────────────────────┘
 *
 *  COMMUNICATION BETWEEN TABS / CONTEXTS:
 *   BroadcastChannel (same origin, all tabs), window.postMessage
 *   (cross-origin iframes/popups — always verify event.origin!),
 *   the "storage" event (fires in OTHER tabs when localStorage changes).
 *
 *  KEY POINTS:
 *  -----------
 *  - Namespace event names ("cart:add") to avoid collisions.
 *  - dispatchEvent is SYNCHRONOUS, like Node's EventEmitter.emit.
 *  - Cancelable custom events let children ask parents for permission.
 * ============================================================
 */

const app = document.getElementById("app");
app.innerHTML = `
  <div id="shop">
    <div id="cart-badge">Cart: 0</div>
    <div class="product" data-sku="KB-1"><button class="add">Add keyboard</button></div>
    <div class="product" data-sku="MS-2"><button class="add">Add mouse</button></div>
  </div>`;

// ─── 1. DISPATCHING A BUBBLING CUSTOM EVENT ──────────────────

const shop = document.getElementById("shop");
const badge = document.getElementById("cart-badge");
let cartCount = 0;

shop.addEventListener("cart:add", (e) => {
  cartCount += e.detail.qty;
  badge.textContent = `Cart: ${cartCount}`;
  console.log(`added ${e.detail.sku} (from <${e.target.className}>)`);
});

// Product "components" don't know about the badge — they just announce
shop.addEventListener("click", (e) => {
  const btn = e.target.closest("button.add");
  if (!btn) return;
  const product = btn.closest(".product");
  product.dispatchEvent(new CustomEvent("cart:add", { detail: { sku: product.dataset.sku, qty: 1 }, bubbles: true }));
});

shop.querySelectorAll("button.add").forEach((b) => b.click());
console.log(badge.textContent);
// Output: added KB-1 (from <product>) / added MS-2 (from <product>) / Cart: 2

// ─── 2. CANCELABLE EVENTS — ASK PERMISSION ───────────────────

function closeModal(modal) {
  const allowed = modal.dispatchEvent(new CustomEvent("modal:before-close", { cancelable: true, detail: { reason: "esc" } }));
  if (!allowed) return "close prevented (unsaved changes)";
  modal.hidden = true;
  return "closed";
}
const modal = document.createElement("dialog");
let hasUnsavedChanges = true;
modal.addEventListener("modal:before-close", (e) => {
  if (hasUnsavedChanges) e.preventDefault();
});
console.log(closeModal(modal)); // Output: close prevented (unsaved changes)
hasUnsavedChanges = false;
console.log(closeModal(modal)); // Output: closed

// ─── 3. EXTENDING EventTarget — A REACTIVE STORE ─────────────

class Store extends EventTarget {
  #state;
  constructor(initial) {
    super();
    this.#state = initial;
  }
  get state() {
    return this.#state;
  }
  setState(updater) {
    const prev = this.#state;
    this.#state = typeof updater === "function" ? updater(prev) : { ...prev, ...updater };
    this.dispatchEvent(new CustomEvent("change", { detail: { prev, next: this.#state } }));
  }
  subscribe(fn) {
    const handler = (e) => fn(e.detail.next, e.detail.prev);
    this.addEventListener("change", handler);
    return () => this.removeEventListener("change", handler); // unsubscribe
  }
}

const store = new Store({ theme: "dark", user: null });
const unsubscribe = store.subscribe((next, prev) => console.log(`theme: ${prev.theme} → ${next.theme}`));
store.setState({ theme: "light" }); // Output: theme: dark → light
unsubscribe();
store.setState({ theme: "dark" });  // (no output — unsubscribed)
console.log(store.state.theme);     // Output: dark

// ─── 4. TYPED-ISH EVENT BUS ON EventTarget ───────────────────

const bus = new EventTarget();
const emit = (type, detail) => bus.dispatchEvent(new CustomEvent(type, { detail }));
const on = (type, fn, opts) => bus.addEventListener(type, (e) => fn(e.detail), opts);

on("toast:show", ({ message, kind }) => console.log(`[toast:${kind}] ${message}`), { once: true });
emit("toast:show", { message: "Saved!", kind: "success" }); // Output: [toast:success] Saved!
emit("toast:show", { message: "ignored", kind: "info" });   // (once → no output)

// ─── 5. dispatchEvent IS SYNCHRONOUS ─────────────────────────

const syncLog = [];
bus.addEventListener("ping", () => syncLog.push("listener"));
syncLog.push("before");
bus.dispatchEvent(new Event("ping"));
syncLog.push("after");
console.log(syncLog.join(" → ")); // Output: before → listener → after

// ─── 6. CROSS-TAB: BroadcastChannel ──────────────────────────

if (typeof BroadcastChannel !== "undefined") {
  const sender = new BroadcastChannel("auth");
  const receiver = new BroadcastChannel("auth"); // imagine this one lives in ANOTHER tab
  receiver.onmessage = (e) => {
    console.log("other tab received:", e.data); // Output (async): other tab received: { type: 'logout' }
    sender.close();
    receiver.close();
  };
  sender.postMessage({ type: "logout" }); // log out everywhere at once
}

// ─── 7. CROSS-ORIGIN: postMessage (reference) ────────────────

/*
   // parent page
   iframe.contentWindow.postMessage({ type: "resize", height: 400 }, "https://widget.example.com");

   // inside the iframe / receiver — ALWAYS validate origin and shape
   window.addEventListener("message", (e) => {
     if (e.origin !== "https://app.example.com") return;      // ignore strangers
     if (e.data?.type === "resize") resizeTo(e.data.height);
   });
*/

// ─── 8. WEB COMPONENT EMITTING EVENTS ────────────────────────

if (typeof customElements !== "undefined" && !customElements.get("star-rating")) {
  customElements.define(
    "star-rating",
    class extends HTMLElement {
      connectedCallback() {
        this.innerHTML = [1, 2, 3, 4, 5].map((n) => `<button data-v="${n}">☆</button>`).join("");
        this.addEventListener("click", (e) => {
          const v = Number(e.target.dataset.v);
          if (!v) return;
          this.dispatchEvent(new CustomEvent("rating-change", { detail: { value: v }, bubbles: true, composed: true }));
        });
      }
    }
  );
}
const rating = document.createElement("star-rating");
app.append(rating);
app.addEventListener("rating-change", (e) => console.log("rated", e.detail.value), { once: true });
rating.querySelector('[data-v="4"]')?.click(); // Output: rated 4
