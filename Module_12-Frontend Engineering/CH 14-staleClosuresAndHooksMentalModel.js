/*
 * ============================================================
 *  CH 14 - Stale Closures & the Hooks Mental Model (in Plain JS)
 * ============================================================
 *
 *  THEORY:
 *  -------
 *  A React function component is just a function that runs on EVERY
 *  render. Each render has its OWN props, state and event handlers —
 *  "snapshots" captured by closures (Module_04 closures!).
 *
 *  Hooks work because React stores state in an ARRAY per component,
 *  indexed by CALL ORDER:
 *      render 1: useState → slot 0, useState → slot 1, useEffect → slot 2
 *  → That's why hooks can't be called conditionally or in loops.
 *
 *  STALE CLOSURE = a callback created in an OLD render that still reads
 *  that render's values (setInterval, event listeners, async callbacks).
 *
 *  ┌────────────────────────────┬─────────────────────────────────────────┐
 *  │ Symptom                    │ Fix                                     │
 *  ├────────────────────────────┼─────────────────────────────────────────┤
 *  │ interval always sees 0     │ functional update: setN(n => n + 1)     │
 *  │ handler reads old prop     │ add it to the effect's deps             │
 *  │ need latest value, no      │ useRef + ref.current = value            │
 *  │ re-subscribe               │ (or useEffectEvent)                     │
 *  │ effect runs every render   │ unstable deps → useMemo/useCallback     │
 *  └────────────────────────────┴─────────────────────────────────────────┘
 *
 *  KEY POINTS:
 *  -----------
 *  - The dependency array is a list of values the effect CLOSES OVER.
 *    Lying about deps = stale closures. Trust eslint-plugin-react-hooks.
 *  - Effects run AFTER render; cleanup runs before the next effect and
 *    on unmount.
 *  - In StrictMode (dev) React mounts → unmounts → mounts again to reveal
 *    missing cleanups.
 * ============================================================
 */

// ─── 1. A MINI REACT: useState, useEffect, useRef, useMemo ───

function createRuntime() {
  let hooks = [];
  let index = 0;
  let component;
  let pendingEffects = [];
  let renderCount = 0;

  function render() {
    index = 0;
    renderCount++;
    const output = component();
    // commit phase: run effects after "painting"
    pendingEffects.forEach((run) => run());
    pendingEffects = [];
    return output;
  }

  function useState(initial) {
    const i = index++;
    if (!(i in hooks)) hooks[i] = typeof initial === "function" ? initial() : initial;
    const setState = (next) => {
      const value = typeof next === "function" ? next(hooks[i]) : next;
      if (Object.is(value, hooks[i])) return;
      hooks[i] = value;
      render(); // React batches & schedules; we re-render synchronously for clarity
    };
    return [hooks[i], setState];
  }

  function useRef(initial) {
    const i = index++;
    hooks[i] ??= { current: initial };
    return hooks[i];
  }

  const depsChanged = (prev, next) => !prev || !next || next.some((d, k) => !Object.is(d, prev[k]));

  function useEffect(effect, deps) {
    const i = index++;
    const prev = hooks[i];
    if (!depsChanged(prev?.deps, deps)) return;
    pendingEffects.push(() => {
      prev?.cleanup?.();
      hooks[i] = { deps, cleanup: effect() };
    });
  }

  function useMemo(factory, deps) {
    const i = index++;
    const prev = hooks[i];
    if (prev && !depsChanged(prev.deps, deps)) return prev.value;
    hooks[i] = { deps, value: factory() };
    return hooks[i].value;
  }

  const useCallback = (fn, deps) => useMemo(() => fn, deps);

  function mount(fn) {
    component = fn;
    hooks = [];
    return render();
  }
  function unmount() {
    hooks.forEach((h) => h?.cleanup?.());
  }
  return { mount, unmount, useState, useEffect, useRef, useMemo, useCallback, renders: () => renderCount };
}

const delay = (ms) => new Promise((r) => setTimeout(r, ms));

async function main() {
  // ─── 2. EACH RENDER HAS ITS OWN SNAPSHOT ──────────────────

  {
    const R = createRuntime();
    const clicks = [];
    let ui;
    R.mount(() => {
      const [count, setCount] = R.useState(0);
      ui = {
        count,
        increment: () => setCount(count + 1),
        alertLater: () => setTimeout(() => clicks.push(`alert shows ${count}`), 10), // closes over THIS render's count
      };
    });
    ui.alertLater(); // scheduled during render where count = 0
    ui.increment();
    ui.increment();
    await delay(20);
    console.log(ui.count, clicks); // Output: 2 [ 'alert shows 0' ]  ← each render "sees" its own count
  }

  // ─── 3. THE CLASSIC STALE INTERVAL ────────────────────────

  {
    const R = createRuntime();
    let shown;
    R.mount(() => {
      const [n, setN] = R.useState(0);
      shown = n;
      R.useEffect(() => {
        const id = setInterval(() => setN(n + 1), 5); // ❌ `n` is frozen at 0 from the first render
        return () => clearInterval(id);
      }, []); // ← lying about deps
    });
    await delay(40);
    R.unmount();
    console.log("stale interval count:", shown); // Output: stale interval count: 1  (0 + 1 forever)
  }

  {
    const R = createRuntime();
    let shown;
    R.mount(() => {
      const [n, setN] = R.useState(0);
      shown = n;
      R.useEffect(() => {
        const id = setInterval(() => setN((prev) => prev + 1), 5); // ✅ functional update — no closure over n
        return () => clearInterval(id);
      }, []);
    });
    await delay(40);
    R.unmount();
    console.log("functional update count > 1:", shown > 1); // Output: functional update count > 1: true
  }

  // ─── 4. LATEST-VALUE REF PATTERN (useEffectEvent idea) ────

  {
    const R = createRuntime();
    const logs = [];
    let setRoom;
    let setTheme;
    let connections = 0;
    R.mount(() => {
      const [room, _setRoom] = R.useState("general");
      const [theme, _setTheme] = R.useState("dark");
      setRoom = _setRoom;
      setTheme = _setTheme;
      const themeRef = R.useRef(theme);
      themeRef.current = theme; // always the latest, without being a dependency

      R.useEffect(() => {
        connections++;
        const id = setTimeout(() => logs.push(`connected to #${room} (theme: ${themeRef.current})`), 15);
        return () => clearTimeout(id); // cleanup when room changes
      }, [room]); // reconnect ONLY when room changes, not when theme changes
    });
    setTheme("light"); // no reconnect
    setRoom("random"); // reconnect
    await delay(30);
    console.log(connections, logs); // Output: 2 [ 'connected to #random (theme: light)' ]
  }

  // ─── 5. WHY HOOK ORDER MATTERS ────────────────────────────

  {
    const R = createRuntime();
    let showExtra = true;
    let snapshot;
    let rerender;
    R.mount(() => {
      const [a, setA] = R.useState("A");
      if (showExtra) R.useState("EXTRA"); // ❌ conditional hook
      const [b] = R.useState("B");
      snapshot = { a, b };
      rerender = () => setA("A2");
    });
    console.log(snapshot); // Output: { a: 'A', b: 'B' }
    showExtra = false;
    rerender();
    console.log(snapshot); // Output: { a: 'A2', b: 'EXTRA' }  ← slots shifted: b now reads slot 1!
  }

  // ─── 6. useMemo / useCallback KEEP REFERENCES STABLE ──────

  {
    const R = createRuntime();
    const handlers = [];
    let effectRuns = 0;
    let bump;
    R.mount(() => {
      const [, setTick] = R.useState(0);
      bump = () => setTick((t) => t + 1);
      const onSave = R.useCallback(() => "saved", []); // same function every render
      const options = R.useMemo(() => ({ retries: 3 }), []);
      handlers.push(onSave);
      R.useEffect(() => {
        effectRuns++;
      }, [options]); // would re-run every render if options were an inline object
    });
    bump();
    bump();
    console.log(R.renders(), handlers[0] === handlers[2], effectRuns); // Output: 3 true 1
  }

  // ─── 7. EFFECT CLEANUP & STRICT MODE DOUBLE-MOUNT ─────────

  {
    const subscriptions = new Set();
    const mountComponent = () => {
      const R = createRuntime();
      R.mount(() => {
        R.useEffect(() => {
          const sub = Symbol("sub");
          subscriptions.add(sub);
          return () => subscriptions.delete(sub); // remove this line → leak doubles in StrictMode
        }, []);
      });
      return R;
    };
    // StrictMode dev behaviour: mount → unmount → mount
    mountComponent().unmount();
    const live = mountComponent();
    console.log("active subscriptions:", subscriptions.size); // Output: active subscriptions: 1
    live.unmount();
  }

  // ─── 8. ASYNC RACE IN EFFECTS — IGNORE STALE RESULTS ──────

  {
    const R = createRuntime();
    let setId;
    let shownUser;
    const fakeFetch = (id) => delay(id === 1 ? 30 : 5).then(() => `user-${id}`); // user 1 is slower
    R.mount(() => {
      const [id, _setId] = R.useState(1);
      const [user, setUser] = R.useState(null);
      setId = _setId;
      shownUser = user;
      R.useEffect(() => {
        let ignore = false; // each effect run has its OWN flag (closure!)
        fakeFetch(id).then((u) => !ignore && setUser(u));
        return () => {
          ignore = true;
        };
      }, [id]);
    });
    setId(2); // user switches quickly
    await delay(50);
    console.log("shown:", shownUser); // Output: shown: user-2  (user-1 arrived later but was ignored)
  }
}

main();
