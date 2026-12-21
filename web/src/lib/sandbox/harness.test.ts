// @vitest-environment node
/** End-to-end tests of the sandbox harness, hosted in real Node worker_threads. */
import { describe, expect, it } from "vitest";
import { runInNode } from "../../../scripts/sandbox/node-runner";
import type { RunEvent } from "./protocol";

const run = (
  code: string,
  extra: Partial<Parameters<typeof runInNode>[0]> = {},
  opts?: Parameters<typeof runInNode>[1],
) => runInNode({ code, language: "js", ...extra }, opts);
const logs = (events: RunEvent[]) => events.flatMap((e) => (e.type === "console" ? [e.text] : []));
const errorOf = (events: RunEvent[]) => events.find((e) => e.type === "error");

describe("sandbox harness", () => {
  it("prints like Node and waits for timers and promises", async () => {
    const { status, events } = await run(`
      console.log("start", { a: [1, 2] });
      setTimeout(() => console.log("timeout"), 20);
      Promise.resolve().then(() => console.log("microtask"));
      const p = new Promise((r) => setTimeout(() => r(42), 5));
      console.log(p);
      await p;
      console.log(p, Promise.reject(new Error("x")).catch(() => {}) instanceof Promise);
    `);
    expect(status).toBe("ok");
    expect(logs(events)).toEqual(["start { a: [ 1, 2 ] }", "Promise { <pending> }", "microtask", "Promise { 42 }  true".replace("  ", " "), "timeout"]); // prettier-ignore
  });

  it("keeps Node's microtask/macrotask ordering", async () => {
    const { events } = await run(`
      console.log(1);
      setTimeout(() => console.log(2), 0);
      Promise.resolve().then(() => console.log(3));
      (async () => { console.log(4); await null; console.log(5); })();
      queueMicrotask(() => console.log(6));
      console.log(7);
    `);
    expect(logs(events)).toEqual(["1", "4", "7", "3", "5", "6", "2"]);
  });

  it("reports uncaught errors with the line, and stops like Node", async () => {
    const { status, events } = await run(
      `console.log("a");\nsetTimeout(() => { null.x; }, 1);\nsetTimeout(() => console.log("never"), 30);`,
    );
    expect(status).toBe("error");
    expect(errorOf(events)).toMatchObject({ kind: "uncaught", name: "TypeError", line: 2 });
    expect(logs(events)).toEqual(["a"]);
  });

  it("reports unhandled rejections", async () => {
    const { events } = await run(`Promise.reject(new RangeError("nope"));`);
    expect(errorOf(events)).toMatchObject({ kind: "unhandled", name: "RangeError", message: "nope" });
  });

  it("reports syntax errors with a line", async () => {
    const { events } = await run(`const a = 1;\nconst = 2;`);
    expect(errorOf(events)).toMatchObject({ kind: "syntax", line: 2 });
  });

  it("kills infinite loops", async () => {
    const { status, events } = await run(`while (true) {}`, {}, { stallMs: 500 });
    expect(status).toBe("timeout");
    expect(errorOf(events)).toMatchObject({ kind: "limit" });
  });

  it("stops runaway output", async () => {
    const { events } = await run(`for (let i = 0; i < 5000; i++) console.log(i);`, { maxLines: 50 });
    expect(logs(events)).toHaveLength(50);
    expect(errorOf(events)).toMatchObject({ kind: "limit" });
  });

  it("mutes output whose stack only touches muted lines", async () => {
    const code = [
      "function helper(x) { console.log('helper', x); }", // 1 (muted setup)
      "console.log('setup');", // 2 (muted)
      "setTimeout(() => console.log('setup timer'), 1);", // 3 (muted)
      "helper('from section');", // 4 (visible: the call comes from here)
    ].join("\n");
    const { events } = await run(code, { mutedLines: [[1, 3]] });
    expect(logs(events)).toEqual(["helper from section"]);
  });

  it("transpiles TypeScript and ES modules", async () => {
    const { status, events } = await run(
      `import type { X } from "./x";\nenum Color { Red, Green }\nconst c: Color = Color.Green;\nexport const out = c;\nconsole.log(Color[c], this);`,
      { language: "ts" },
    );
    expect(status).toBe("ok");
    expect(logs(events)).toEqual(["Green { out: 1 }".replace(" { out: 1 }", " { out: 1 }")]);
  });

  it("explains missing Node modules", async () => {
    const { events } = await run(`const fs = require("fs");`);
    expect(errorOf(events)).toMatchObject({ message: expect.stringContaining("Cannot find module 'fs'") });
  });

  it("runs challenge tests in isolation", async () => {
    const { events } = await run(`let calls = 0;\nfunction inc() { return ++calls; }\nconsole.log(inc());`, {
      tests: [
        { name: "sees the program's own call", code: "assert.equal(inc(), 2)" },
        { name: "state is fresh per test", code: "inc(); assert.equal(inc(), 3)" },
        { name: "fails", code: "assert.deepEqual([inc()], [5])" },
        { name: "async ok", code: "await new Promise(r => setTimeout(r, 5)); assert.ok(true)" },
        { name: "console", code: "expectConsole(['1'])", hidden: true },
      ],
    });
    const tests = events.filter((e) => e.type === "test");
    expect(tests.map((t) => [t.name, t.pass])).toEqual([
      ["sees the program's own call", true],
      ["state is fresh per test", true],
      ["fails", false],
      ["async ok", true],
      ["console", true],
    ]);
    expect(tests[2]).toMatchObject({ message: "Expected [ 5 ], got [ 2 ]" });
    expect(logs(events)).toEqual(["1"]); // test runs are silent
  });

  it("checks expected console output", async () => {
    const ok = await run(`console.log("a"); console.log("b ");`, { expectConsole: ["a", "b"] });
    const bad = await run(`console.log("a");`, { expectConsole: ["a", "b"] });
    expect(ok.events.find((e) => e.type === "test")).toMatchObject({ pass: true });
    expect(bad.events.find((e) => e.type === "test")).toMatchObject({ pass: false });
  });
});
