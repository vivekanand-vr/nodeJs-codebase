/*
 * ============================================================
 *  CH 09 - Debounce & Throttle
 * ============================================================
 *
 *  THEORY:
 *  -------
 *  Both limit how often a function runs when events fire rapidly
 *  (typing, scrolling, resizing, mouse moves, API calls).
 *
 *  DEBOUNCE: wait until events STOP for `wait` ms, then run ONCE.
 *    events:  x x x x       x x         x
 *    runs:              ●          ●          ●     (trailing)
 *    → search-as-you-type, autosave, window resize "done", validation
 *
 *  THROTTLE: run AT MOST once every `wait` ms while events continue.
 *    events:  x x x x x x x x x x x x
 *    runs:    ●       ●       ●       ●
 *    → scroll position tracking, infinite scroll, drag, rate limiting
 *
 *  OPTIONS:
 *   leading  → run on the FIRST event immediately
 *   trailing → run after the last event (default for debounce)
 *   maxWait  → debounce that still guarantees a run every N ms
 *
 *  KEY POINTS:
 *  -----------
 *  - Keep `this` and the latest arguments (use a regular function +
 *    apply, and store lastArgs).
 *  - Provide cancel() / flush() — needed on component unmount.
 *  - In React, create the debounced fn ONCE (useMemo/useRef), otherwise
 *    each render makes a new timer and debouncing never works.
 *  - For animations, prefer requestAnimationFrame-based throttling.
 * ============================================================
 */

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ─── 1. BASIC DEBOUNCE ───────────────────────────────────────

function debounce(fn, wait) {
  let timer;
  return function (...args) {
    clearTimeout(timer);
    timer = setTimeout(() => fn.apply(this, args), wait);
  };
}

// ─── 2. FULL DEBOUNCE: leading / trailing / cancel / flush ───

function debounceAdvanced(fn, wait, { leading = false, trailing = true } = {}) {
  let timer = null;
  let lastArgs;
  let lastThis;

  function invoke() {
    const args = lastArgs;
    const ctx = lastThis;
    lastArgs = lastThis = undefined;
    return fn.apply(ctx, args);
  }

  function debounced(...args) {
    lastArgs = args;
    lastThis = this;
    const isFirstCall = timer === null;
    clearTimeout(timer);
    timer = setTimeout(() => {
      timer = null;
      if (trailing && lastArgs) invoke();
    }, wait);
    if (leading && isFirstCall) invoke(); // fire immediately on the first event of a burst
  }
  debounced.cancel = () => {
    clearTimeout(timer);
    timer = null;
    lastArgs = lastThis = undefined;
  };
  debounced.flush = () => {
    if (timer !== null && lastArgs) {
      clearTimeout(timer);
      timer = null;
      invoke();
    }
  };
  return debounced;
}

// ─── 3. BASIC THROTTLE (timestamp) ───────────────────────────

function throttle(fn, wait) {
  let last = 0;
  return function (...args) {
    const now = Date.now();
    if (now - last >= wait) {
      last = now;
      fn.apply(this, args);
    }
  };
}

// ─── 4. THROTTLE WITH TRAILING CALL ──────────────────────────

function throttleTrailing(fn, wait) {
  let last = 0;
  let timer = null;
  let pendingArgs = null;
  return function (...args) {
    const remaining = wait - (Date.now() - last);
    if (remaining <= 0) {
      last = Date.now();
      fn.apply(this, args);
    } else {
      pendingArgs = args; // remember the latest event
      timer ??= setTimeout(() => {
        last = Date.now();
        timer = null;
        fn.apply(this, pendingArgs);
      }, remaining);
    }
  };
}

// ─── 5. SIMULATIONS ──────────────────────────────────────────

async function simulate(label, wrapped, events, gapMs) {
  for (const e of events) {
    wrapped(e);
    await sleep(gapMs);
  }
  await sleep(120); // let trailing calls fire
}

async function main() {
  const calls = { debounce: [], leading: [], throttle: [], trailing: [] };

  // User types "hello" quickly (one key every 10ms)
  await simulate("debounce", debounce((q) => calls.debounce.push(q), 50), ["h", "he", "hel", "hell", "hello"], 10);
  console.log("debounce:", calls.debounce); // Output: debounce: [ 'hello' ]

  await simulate(
    "leading",
    debounceAdvanced((q) => calls.leading.push(q), 50, { leading: true, trailing: true }),
    ["h", "he", "hel"],
    10
  );
  console.log("leading+trailing:", calls.leading); // Output: leading+trailing: [ 'h', 'hel' ]

  // Scroll events every 10ms for ~100ms, throttled to 40ms
  const scrollEvents = Array.from({ length: 10 }, (_, i) => i * 10);
  await simulate("throttle", throttle((y) => calls.throttle.push(y), 40), scrollEvents, 10);
  console.log("throttle runs:", calls.throttle.length >= 2 && calls.throttle.length <= 4, "first:", calls.throttle[0]);
  // Output: throttle runs: true first: 0

  await simulate("trailing", throttleTrailing((y) => calls.trailing.push(y), 40), scrollEvents, 10);
  console.log("throttle trailing ends with last value:", calls.trailing.at(-1)); // Output: ... 90

  // ─── 6. cancel() & flush() ─────────────────────────────────

  const saved = [];
  const autosave = debounceAdvanced((doc) => saved.push(doc), 100);
  autosave("draft-1");
  autosave.cancel();               // e.g. component unmounted
  await sleep(150);
  console.log("after cancel:", saved); // Output: after cancel: []

  autosave("draft-2");
  autosave.flush();                // e.g. user clicked "Save now" or tab closing
  console.log("after flush:", saved);  // Output: after flush: [ 'draft-2' ]

  // ─── 7. `this` IS PRESERVED ────────────────────────────────

  const editor = {
    name: "main-editor",
    save: debounce(function () {
      console.log("saving from", this.name); // Output: saving from main-editor
    }, 10),
  };
  editor.save();
  await sleep(30);

  // ─── 8. ASYNC DEBOUNCE (returns a promise of the result) ───

  function debounceAsync(fn, wait) {
    let timer;
    let pending = [];
    return (...args) =>
      new Promise((resolve, reject) => {
        clearTimeout(timer);
        pending.push({ resolve, reject });
        timer = setTimeout(async () => {
          const waiters = pending;
          pending = [];
          try {
            const result = await fn(...args);
            waiters.forEach((w) => w.resolve(result)); // every caller gets the final result
          } catch (e) {
            waiters.forEach((w) => w.reject(e));
          }
        }, wait);
      });
  }
  const searchApi = debounceAsync(async (q) => `results(${q})`, 20);
  const answers = await Promise.all([searchApi("r"), searchApi("re"), searchApi("react")]);
  console.log(answers); // Output: [ 'results(react)', 'results(react)', 'results(react)' ]

  // ─── 9. BROWSER USAGE (reference) ──────────────────────────

  /*
     input.addEventListener("input", debounce((e) => search(e.target.value), 300));
     window.addEventListener("scroll", throttle(updateProgressBar, 100), { passive: true });

     // rAF throttle — at most once per frame
     function rafThrottle(fn) {
       let queued = false;
       return (...args) => {
         if (queued) return;
         queued = true;
         requestAnimationFrame(() => { queued = false; fn(...args); });
       };
     }

     // React: create once!
     const debouncedSave = useMemo(() => debounce(save, 500), []);
     useEffect(() => () => debouncedSave.cancel(), [debouncedSave]);
  */
}

main();
