import { describe, expect, it, vi } from "vitest";
import { frameDocument } from "./document";
import { createGuard, GUARD, guardLoops, LoopTimeout } from "./loop-guard";
import { readFrameEvent } from "./run-frame";
import { createCookieJar, createStorage } from "./storage";

/** Runs guarded code and counts the guard calls. */
function runGuarded(code: string) {
  const guard = vi.fn();
  const result = new Function(GUARD, guardLoops(code))(guard);
  return { result, calls: guard.mock.calls.length };
}

describe("guardLoops", () => {
  it.each([
    ["let n = 0; for (let i = 0; i < 3; i++) n += i; return n;", 3, 3],
    ["let n = 0; while (n < 4) { n++; } return n;", 4, 4],
    ["let n = 0; do n++; while (n < 2); return n;", 2, 2],
    ["let n = 0; for (const a of [1, 2]) for (const b of [1, 2]) n += a * b; return n;", 9, 6],
    ["let s = ''; for (const k in { a: 1, b: 2 }) if (k !== 'a') s += k; return s;", "b", 2],
    ["let i = 0; outer: for (;;) { while (true) { if (++i > 2) break outer; } } return i;", 3, 4],
  ])("keeps the meaning of %s", (code, result, calls) => {
    expect(runGuarded(code)).toEqual({ result, calls });
  });

  it("keeps line numbers and leaves broken code alone", () => {
    const code = "while (a)\n  b();\nawait c;\nreturn;";
    expect(guardLoops(code).split("\n")).toHaveLength(4);
    expect(guardLoops("for (")).toBe("for (");
  });

  it("stops a loop that never pauses", () => {
    const guard = createGuard(20);
    expect(() => {
      for (;;) guard();
    }).toThrow(LoopTimeout);
  });
});

describe("page storage", () => {
  it("behaves like localStorage", () => {
    const s = createStorage();
    s.setItem("n", 5 as unknown as string);
    s.theme = "dark";
    expect([s.getItem("n"), s.getItem("theme"), s.getItem("x"), s.length, s.key(1)]).toEqual(["5", "dark", null, 2, "theme"]); // prettier-ignore
    expect(Object.keys(s)).toEqual(["n", "theme"]);
    expect(() => s.setItem("big", "x".repeat(6 * 1024 * 1024))).toThrow(/quota/);
    s.clear();
    expect(s.length).toBe(0);
  });

  it("sets, reads and expires cookies", () => {
    const jar = createCookieJar();
    jar.set("a=1; path=/");
    jar.set("b=2; max-age=60");
    jar.set("s=secret; HttpOnly");
    expect(jar.get()).toBe("a=1; b=2");
    jar.set("a=; max-age=0");
    expect(jar.get()).toBe("b=2");
  });
});

describe("frame messages", () => {
  it("rebuilds events and drops everything else", () => {
    expect(readFrameEvent({ type: "console", level: "log", text: { evil: 1 } })).toEqual({ type: "console", level: "log", text: "[object Object]" }); // prettier-ignore
    expect(readFrameEvent({ type: "console", level: "nope", text: "" })).toBeNull();
    expect(readFrameEvent({ type: "test", pass: true })).toBeNull();
    expect(readFrameEvent("done")).toBeNull();
  });

  it("keeps CSS from closing its style element", () => {
    expect(frameDocument("", "a{}</style><script>", "x.js")).not.toContain("a{}</style>");
  });
});
