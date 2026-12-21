import { Console } from "node:console";
import { Writable } from "node:stream";
import { describe, expect, it } from "vitest";
import { createConsole, formatTime } from "./console";

/** Run the same calls against Node's Console and ours; compare the combined output. */
function both(
  calls: (
    c: Pick<
      Console,
      "log" | "table" | "group" | "groupEnd" | "count" | "countReset" | "assert" | "dir" | "warn" | "error" | "info"
    >,
  ) => void,
) {
  let node = "";
  const stream = new Writable({
    write(chunk, _enc, cb) {
      node += chunk.toString();
      cb();
    },
  });
  calls(new Console({ stdout: stream, stderr: stream, colorMode: false }));
  const ours: string[] = [];
  calls(createConsole((l) => ours.push(l.text)) as never);
  return { node: node.replace(/\n$/, ""), ours: ours.join("\n") };
}

describe("console matches Node", () => {
  const scenarios: Record<string, Parameters<typeof both>[0]> = {
    "log with format": (c) => c.log("%s=%d", "x", 5, { extra: true }),
    "groups indent nested output": (c) => {
      c.log("top");
      c.group("Group A");
      c.log("inside", { a: 1 });
      c.group();
      c.log("multi\nline");
      c.groupEnd();
      c.groupEnd();
      c.log("after");
    },
    count: (c) => {
      c.count();
      c.count();
      c.count("x");
      c.countReset();
      c.count();
    },
    assert: (c) => {
      c.assert(true, "never");
      c.assert(false, "value was %s", "bad");
      c.assert(false, { a: 1 });
      c.assert(false);
    },
    dir: (c) => c.dir({ a: { b: { c: { d: 1 } } } }, { depth: 0 }),
    "table of objects": (c) =>
      c.table([
        { name: "Ann", age: 30 },
        { name: "Bob", role: "admin" },
      ]),
    "table of primitives": (c) => c.table(["apple", "kiwi", 3]),
    "table of nested object": (c) => c.table({ a: { x: 1, y: [1, 2, 3, 4] }, b: { x: 2, y: "s" } }),
    "table with columns": (c) => c.table([{ a: 1, b: 2, c: 3 }], ["a", "c"]),
    "table of map": (c) => c.table(new Map([["k", { v: 1 }]])),
    "table of set": (c) => c.table(new Set(["x", "y"])),
    "table of primitive value": (c) => c.table("not tabular"),
  };
  it.each(Object.entries(scenarios))("%s", (_name, calls) => {
    const { node, ours } = both(calls);
    expect(ours).toBe(node);
  });
});

describe("levels and timing", () => {
  it("tags lines with their level", () => {
    const lines: { level: string; text: string }[] = [];
    const c = createConsole((l) => lines.push(l));
    c.log("a");
    c.warn("b");
    c.error(new Error("c"));
    expect(lines.map((l) => l.level)).toEqual(["log", "warn", "error"]);
    expect(lines[2].text).toBe("[Error: c]");
  });

  it("prints timers like Node", () => {
    let t = 0;
    const lines: string[] = [];
    const c = createConsole((l) => lines.push(l.text), { now: () => t });
    c.time("load");
    t = 12.3456;
    c.timeLog("load", "half");
    t = 1500;
    c.timeEnd("load");
    c.timeEnd("load");
    expect(lines).toEqual(["load: 12.346ms half", "load: 1.500s", "No such label 'load' for console.timeEnd()"]);
    expect(formatTime(61_500)).toBe("1:01.500 (m:ss.mmm)");
  });
});
