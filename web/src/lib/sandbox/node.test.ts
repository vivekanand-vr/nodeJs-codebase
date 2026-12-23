// @vitest-environment node
/** The simulated Node runtime, run through the sandbox harness in real worker_threads. */
import { describe, expect, it } from "vitest";
import { runInNode } from "../../../scripts/sandbox/node-runner";
import type { RunEvent, SimRequest } from "./protocol";

const run = (code: string, requests?: SimRequest[]) => runInNode({ code, language: "js", node: true, requests });
const logs = (events: RunEvent[]) => events.flatMap((e) => (e.type === "console" ? [e.text] : []));
const responses = (events: RunEvent[]) => events.flatMap((e) => (e.type === "http" ? [e] : []));

describe("simulated Node runtime", () => {
  it("orders nextTick, promises, timers and immediates like Node", async () => {
    const { events } = await run(`
      const fs = require("node:fs");
      fs.readFile(__filename, () => {
        setTimeout(() => console.log("timeout"), 0);
        setImmediate(() => console.log("immediate"));
        process.nextTick(() => console.log("tick"));
        Promise.resolve().then(() => console.log("promise"));
      });
    `);
    expect(logs(events)).toEqual(["tick", "promise", "immediate", "timeout"]);
  });

  it("keeps files in memory across appends", async () => {
    const { events } = await run(`
      const fs = require("fs");
      fs.mkdirSync("data/logs", { recursive: true });
      fs.writeFileSync("data/logs/a.txt", "one");
      fs.appendFileSync("data/logs/a.txt", "two");
      console.log(fs.readFileSync("data/logs/a.txt", "utf8"), fs.statSync("data/logs/a.txt").size);
      console.log(fs.readdirSync("data"));
    `);
    expect(logs(events)).toEqual(["onetwo 6", "[ 'logs' ]"]);
  });

  it("joins process.stdout.write with the next printed line, and env values are strings", async () => {
    const { events } = await run(`
      process.stdout.write("a ");
      process.stdout.write("b ");
      console.log("c");
      process.env.N = 1;
      console.log(typeof process.env.N);
    `);
    expect(logs(events)).toEqual(["a b c", "string"]);
  });

  it("lets a program declare its own `process`", async () => {
    const { status, events } = await run(`const process = 1; console.log(process);`);
    expect(status).toBe("ok");
    expect(logs(events)).toEqual(["1"]);
  });

  it("answers fetch from the program's own server", async () => {
    const { events } = await run(`
      const http = require("node:http");
      const server = http.createServer((req, res) => res.end("hi " + req.url));
      server.listen(3000, async () => {
        console.log(await (await fetch("http://localhost:3000/x")).text());
        server.close();
      });
    `);
    expect(logs(events)).toEqual(["hi /x"]);
  });

  it("sends requests to an Express app, replaying them in order", async () => {
    const { events } = await run(
      `
      const express = require("express");
      const app = express();
      app.use(express.json());
      const items = [];
      app.post("/items", (req, res) => { items.push(req.body.name); res.status(201).json(items); });
      app.get("/items/:i", (req, res) => res.send(items[req.params.i]));
      app.listen(3000);
    `,
      [
        { method: "POST", path: "/items", body: '{"name":"a"}', headers: { "content-type": "application/json" } },
        { method: "GET", path: "/items/0" },
        { method: "GET", path: "/missing" },
      ],
    );
    expect(responses(events).map((e) => [e.response?.status, e.response?.body])).toEqual([
      [201, '["a"]'],
      [200, "a"],
      [404, expect.stringContaining("Cannot GET /missing")],
    ]);
  });

  it("says when nothing is listening", async () => {
    const { events } = await run(`console.log("no server")`, [{ method: "GET", path: "/" }]);
    expect(responses(events)[0]).toMatchObject({ response: null, error: expect.stringContaining("listen") });
  });
});
