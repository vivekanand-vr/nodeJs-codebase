/**
 * Draws the lesson diagrams into public/diagrams/*.svg (`npm run diagrams`). Colours are the
 * site's theme tokens with light-theme fallbacks, so a file also looks right opened on its own.
 * A lesson shows one with a comment line: ![description](../web/public/diagrams/<name>.svg)
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const OUT = join(dirname(fileURLToPath(import.meta.url)), "..", "public", "diagrams");

const STYLE = `.dg-bg{fill:var(--bg,#fffdf0)}
.dg-box{fill:var(--surface,#fff);stroke:var(--border,#ede3b0);stroke-width:1.5}
.dg-hi{fill:var(--surface-2,#fff8d6);stroke:var(--accent-text,#7a6a00);stroke-width:1.5}
.dg-t{fill:var(--text,#17170f);font-family:var(--font-geist-sans),system-ui,sans-serif}
.dg-m{fill:var(--text-muted,#5c5a45)}
.dg-a{fill:var(--accent-text,#7a6a00)}
.dg-code{font-family:var(--font-geist-mono),ui-monospace,monospace}
.dg-line{fill:none;stroke:var(--text-muted,#5c5a45);stroke-width:1.75}
.dg-dash{stroke-dasharray:5 5}
.dg-head{fill:var(--text-muted,#5c5a45)}
.dg-dot{fill:var(--accent-text,#7a6a00)}`;

const esc = (s) => s.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");

function canvas(name, width, height, label) {
  const parts = [];
  const add = (s) => (parts.push(s), api);
  const text = (x, y, s, { anchor = "middle", size = 14, bold, muted, accent, code } = {}) => {
    const cls = ["dg-t", muted && "dg-m", accent && "dg-a", code && "dg-code"].filter(Boolean).join(" ");
    const weight = bold ? ' font-weight="600"' : "";
    return add(`<text x="${x}" y="${y}" class="${cls}" font-size="${size}" text-anchor="${anchor}" xml:space="preserve"${weight}>${esc(s)}</text>`); // prettier-ignore
  };
  /** A card with a centred title and smaller lines under it. */
  const box = (x, y, w, h, title, lines = [], { hi, code, align = "middle", size = 13 } = {}) => {
    add(`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="10" class="${hi ? "dg-hi" : "dg-box"}"/>`);
    const tx = align === "middle" ? x + w / 2 : x + 16;
    const block = (title ? 20 : 0) + lines.length * (size + 6);
    let ty = y + (h - block) / 2 + (title ? 15 : size);
    if (title) {
      text(tx, ty, title, { anchor: align, bold: true, size: 15, code });
      ty += 21;
    }
    for (const line of lines) {
      text(tx, ty, line, { anchor: align, muted: !!title, size, code });
      ty += size + 6;
    }
    return api;
  };
  const path = (d, { head = true, dashed } = {}) =>
    add(`<path d="${d}" class="dg-line${dashed ? " dg-dash" : ""}"${head ? ` marker-end="url(#${name}-head)"` : ""}/>`);
  const arrow = (x1, y1, x2, y2, opts) => path(`M${x1} ${y1}L${x2} ${y2}`, opts);
  const dot = (x, y, r = 6) => add(`<circle cx="${x}" cy="${y}" r="${r}" class="dg-dot"/>`);
  const save = () => {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" role="img" aria-label="${esc(label)}">
<style>${STYLE}</style>
<defs><marker id="${name}-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" class="dg-head"/></marker></defs>
<rect width="${width}" height="${height}" rx="12" class="dg-bg"/>
${parts.join("\n")}
</svg>
`;
    writeFileSync(join(OUT, `${name}.svg`), svg);
  };
  const api = { text, box, path, arrow, dot, save };
  return api;
}

const diagrams = {
  "language-engine-runtime": [
    760,
    330,
    "A JavaScript runtime contains an engine, which implements the language, plus host APIs and an event loop",
    (c) => {
      c.box(20, 20, 720, 290, "", [], {});
      c.text(40, 50, "RUNTIME = engine + host APIs + event loop", { anchor: "start", bold: true });
      c.box(40, 68, 400, 222, "", [], { hi: true });
      c.text(60, 96, "ENGINE: parses, compiles (JIT), executes", { anchor: "start", bold: true });
      c.box(60, 112, 360, 72, "Language (ECMAScript)", ["the spec: syntax + semantics"]);
      c.text(240, 216, "V8: Chrome, Node, Deno", { muted: true });
      c.text(240, 238, "SpiderMonkey: Firefox", { muted: true });
      c.text(240, 260, "JavaScriptCore: Safari, Bun", { muted: true });
      c.box(460, 68, 260, 66, "Browser APIs", ["DOM, fetch, localStorage"]);
      c.box(460, 146, 260, 66, "Node.js APIs (libuv)", ["fs, http, process, Buffer"]);
      c.box(460, 224, 260, 66, "Event loop", ["runs callbacks when the stack is empty"], { size: 12 });
    },
  ],

  "engine-pipeline": [
    760,
    250,
    "V8 parses source into an AST, the Ignition interpreter runs bytecode, TurboFan compiles hot functions to machine code and deoptimises when assumptions break",
    (c) => {
      c.box(20, 40, 130, 70, "Source", ["your code"]);
      c.arrow(150, 75, 184, 75);
      c.box(186, 40, 130, 70, "Parser", ["builds the AST"]);
      c.arrow(316, 75, 350, 75);
      c.box(352, 40, 170, 70, "Ignition", ["runs bytecode"], { hi: true });
      c.arrow(522, 75, 566, 75);
      c.box(568, 40, 172, 70, "TurboFan", ["optimising JIT"], { hi: true });
      c.text(545, 30, "hot code", { accent: true, size: 13 });
      c.arrow(654, 110, 654, 160);
      c.box(568, 162, 172, 66, "Machine code", ["fast path"]);
      c.path("M568 195H437V112", { dashed: true });
      c.text(437, 217, '"deopt": types changed, back to bytecode', { muted: true, size: 13 });
    },
  ],

  "js-event-loop-queues": [
    640,
    440,
    "The call stack runs first, then the whole microtask queue, then one macrotask, and the cycle repeats",
    (c) => {
      c.box(100, 20, 440, 82, "1. Call stack", ["all synchronous code, line by line"], { hi: true });
      c.arrow(320, 102, 320, 146);
      c.text(334, 128, "when the stack is empty", { anchor: "start", muted: true, size: 13 });
      c.box(100, 148, 440, 100, "2. Microtask queue (drained completely)", [
        ".then / .catch / .finally, queueMicrotask,",
        "MutationObserver",
      ]);
      c.arrow(320, 248, 320, 292);
      c.text(334, 274, "when no microtasks are left", { anchor: "start", muted: true, size: 13 });
      c.box(100, 294, 440, 100, "3. Macrotask queue (one per turn)", [
        "setTimeout, setInterval,",
        "setImmediate (Node), I/O callbacks",
      ]);
      c.path("M100 344H50V198H98");
      c.text(320, 424, "Sync code → ALL microtasks → ONE macrotask → ALL microtasks → …", { accent: true });
    },
  ],

  "node-event-loop-phases": [
    760,
    520,
    "The six phases of the Node.js event loop, run in a cycle; process.nextTick and microtasks run between every callback",
    (c) => {
      const phases = [
        ["1. timers", "expired setTimeout / setInterval callbacks"],
        ["2. pending callbacks", "deferred system errors, e.g. ECONNREFUSED"],
        ["3. idle, prepare", "internal"],
        ["4. poll", "new I/O events and callbacks; waits here when idle"],
        ["5. check", "setImmediate callbacks"],
        ["6. close callbacks", "'close' events, e.g. socket.destroy()"],
      ];
      phases.forEach(([title, what], i) => {
        const y = 20 + i * 76;
        c.box(80, y, 420, 58, title, [what], { hi: i === 0 || i === 3 || i === 4 });
        if (i < 5) c.arrow(290, y + 58, 290, y + 74);
      });
      c.path("M80 429H40V49H78");
      c.box(530, 180, 210, 130, "Between EVERY callback", ["process.nextTick queue,", "then promise microtasks"], {
        hi: true,
      });
      c.text(290, 500, "…and round again while there is work", { muted: true, size: 13 });
    },
  ],

  "prototype-chain": [
    760,
    190,
    "myArr links to Array.prototype, which links to Object.prototype, which links to null",
    (c) => {
      c.box(20, 40, 160, 100, "myArr", ["own: 0, 1, length"], { hi: true, code: true, size: 12 });
      c.arrow(180, 90, 232, 90);
      c.box(234, 40, 210, 100, "Array.prototype", ["map, filter, push, …"], { code: true, size: 12 });
      c.arrow(444, 90, 496, 90);
      c.box(498, 40, 190, 100, "Object.prototype", ["toString,", "hasOwnProperty, …"], { code: true, size: 12 });
      c.arrow(688, 90, 708, 90);
      c.text(728, 95, "null", { code: true, bold: true });
      c.text(380, 170, "[[Prototype]] links: a property read walks right until it is found", { muted: true, size: 13 });
    },
  ],

  "shallow-copy": [
    640,
    250,
    "An original object and its shallow copy are two objects that share the same nested object",
    (c) => {
      c.box(30, 30, 240, 72, "original", ["{ a: 1, nested: ● }"], { code: true });
      c.box(30, 140, 240, 72, "shallow", ["{ a: 1, nested: ● }"], { code: true });
      c.box(420, 85, 190, 72, "one shared object", ["{ b: 2 }"], { hi: true });
      c.path("M270 66C350 66 350 108 418 108");
      c.path("M270 176C350 176 350 134 418 134");
      c.text(320, 236, "Changing nested.b through either name changes both", { muted: true, size: 13 });
    },
  ],

  "debounce-throttle": [
    760,
    330,
    "Debounce runs once after each burst of events stops; throttle runs at a steady interval while events continue",
    (c) => {
      const row = (y, label, xs, fill) => {
        c.text(96, y + 5, label, { anchor: "end", muted: true, size: 13 });
        c.arrow(110, y, 730, y, { head: true });
        xs.forEach((x) => (fill ? c.dot(x, y, 8) : c.dot(x, y, 4)));
      };
      c.text(20, 34, "DEBOUNCE: wait until events stop, then run once", { anchor: "start", bold: true });
      row(70, "events", [130, 160, 190, 220, 360, 390, 560]);
      row(115, "runs", [285, 455, 625], true);
      c.text(20, 184, "THROTTLE: run at most once per interval", { anchor: "start", bold: true });
      row(220, "events", [130, 165, 200, 235, 270, 305, 340, 375, 410, 445, 480, 515]);
      row(265, "runs", [130, 270, 410, 550], true);
      c.text(420, 312, "time →", { muted: true, size: 13 });
    },
  ],

  "schema-inference": [
    760,
    220,
    "One schema gives both a TypeScript type through z.infer and runtime validation through parse",
    (c) => {
      c.box(20, 70, 180, 80, "schema", ["the one source of truth"], { hi: true, code: true, size: 12 });
      c.path("M200 90C270 90 270 52 338 52");
      c.text(250, 40, "z.infer", { code: true, accent: true, size: 13 });
      c.box(340, 20, 380, 64, "TypeScript type", ["compile time: checked by tsc"]);
      c.path("M200 130C270 130 270 168 338 168");
      c.text(250, 190, ".parse(req.body)", { code: true, accent: true, size: 13 });
      c.box(340, 136, 380, 64, "Typed, trusted data", ["run time: bad input is rejected"]);
    },
  ],

  "node-architecture": [
    760,
    380,
    "Your JavaScript runs on one thread on top of Node core modules, which use the V8 engine and libuv",
    (c) => {
      c.box(20, 20, 720, 60, "Your JavaScript (single thread)", [], { hi: true });
      c.arrow(380, 80, 380, 98);
      c.box(20, 100, 720, 60, "Node core modules", ["fs, http, crypto, stream, events …"]);
      c.arrow(200, 160, 200, 178);
      c.arrow(560, 160, 560, 178);
      c.box(20, 180, 350, 180, "V8 engine", ["JIT compiles JavaScript", "heap and garbage collector"]);
      c.box(390, 180, 350, 180, "", []);
      c.text(565, 208, "libuv", { bold: true, size: 15 });
      c.box(406, 222, 318, 34, "", ["event loop"], { hi: true });
      c.box(406, 264, 318, 34, "", ["OS async I/O for network sockets"]);
      c.box(406, 306, 318, 40, "", ["thread pool (4): fs, dns.lookup, crypto, zlib"], { size: 12 });
    },
  ],

  "http-request-response": [
    760,
    300,
    "An HTTP request has a method line, headers and a body; the response has a status line, headers and a body",
    (c) => {
      c.box(20, 40, 350, 190, "", ["POST /api/v1/users HTTP/1.1", "Host: api.example.com", "Content-Type: application/json", "Authorization: Bearer eyJ…", "", '{"name":"Ana"}'], { code: true, align: "start" }); // prettier-ignore
      c.box(400, 40, 340, 190, "", ["HTTP/1.1 201 Created", "Content-Type: application/json", "Location: /api/v1/users/42", "", '{"id":42,"name":"Ana"}'], { code: true, align: "start", hi: true }); // prettier-ignore
      c.text(195, 28, "REQUEST (client)", { bold: true });
      c.text(570, 28, "RESPONSE (server)", { bold: true });
      c.path("M195 232V262H570V232");
      c.text(382, 284, "stateless: each request stands on its own", { muted: true, size: 13 });
    },
  ],

  "jwt-anatomy": [
    760,
    250,
    "A JWT is a base64url header, payload and signature joined with dots; the payload is not encrypted",
    (c) => {
      c.box(20, 30, 200, 120, "header", ['{"alg":"HS256",', ' "typ":"JWT"}'], { code: true, size: 12 });
      c.text(236, 98, ".", { bold: true, size: 30 });
      c.box(252, 30, 240, 120, "payload", ['{"sub":"42",', ' "role":"admin",', ' "iat":…, "exp":…}'], {
        code: true,
        size: 12,
      });
      c.text(508, 98, ".", { bold: true, size: 30 });
      c.box(524, 30, 216, 120, "signature", ["HMAC-SHA256(", "header.payload, SECRET)"], {
        code: true,
        size: 12,
        hi: true,
      });
      c.text(256, 180, "base64url only: anyone can READ these", { accent: true, size: 13 });
      c.text(632, 180, "proves nothing was changed", { accent: true, size: 13 });
      c.text(380, 222, "token = base64url(header).base64url(payload).base64url(signature)", {
        code: true,
        muted: true,
        size: 13,
      });
    },
  ],

  "test-pyramid": [
    720,
    300,
    "The test pyramid: many fast unit tests at the base, fewer integration tests, and few slow end-to-end tests on top",
    (c) => {
      c.box(250, 20, 120, 70, "E2E", ["few"]);
      c.box(170, 104, 280, 70, "Integration", ["some"]);
      c.box(60, 188, 500, 80, "Unit", ["many"], { hi: true });
      c.text(385, 60, "real browser or API: slow, brittle", { anchor: "start", muted: true, size: 13 });
      c.text(465, 135, "HTTP + DB together", { anchor: "start", muted: true, size: 13 });
      c.text(310, 290, "pure functions and classes: fast", { muted: true, size: 13 });
      c.arrow(690, 260, 690, 40);
      c.text(678, 230, "slower", { anchor: "end", muted: true, size: 13 });
    },
  ],

  "dom-tree": [
    560,
    400,
    'The DOM tree: document contains html, which contains head and body; body contains div#app, which contains the text "Hello"',
    (c) => {
      c.box(180, 20, 200, 44, "document", [], { code: true });
      c.arrow(280, 64, 280, 90);
      c.box(180, 92, 200, 44, "html", [], { code: true });
      c.path("M280 136V152H150V170");
      c.path("M280 136V152H410V170");
      c.box(60, 172, 180, 44, "head", [], { code: true });
      c.box(320, 172, 180, 44, "body", [], { code: true });
      c.arrow(410, 216, 410, 242);
      c.box(320, 244, 180, 44, "div#app", [], { code: true, hi: true });
      c.arrow(410, 288, 410, 314);
      c.box(320, 316, 180, 44, '"Hello"', [], { code: true });
      c.text(306, 271, "element node", { anchor: "end", muted: true, size: 13 });
      c.text(306, 343, "text node", { anchor: "end", muted: true, size: 13 });
    },
  ],

  "event-propagation": [
    640,
    360,
    "A click travels down from window in the capture phase, reaches the target, then bubbles back up",
    (c) => {
      c.box(230, 20, 180, 52, "window", [], { code: true });
      c.box(230, 150, 180, 52, "<ul>", [], { code: true });
      c.box(230, 280, 180, 52, "<li>  (clicked)", [], { code: true, hi: true });
      c.arrow(280, 72, 280, 148);
      c.arrow(280, 202, 280, 278);
      c.arrow(360, 278, 360, 204);
      c.arrow(360, 148, 360, 74);
      c.text(264, 115, "1. CAPTURE", { anchor: "end", accent: true, bold: true });
      c.text(264, 246, "going down", { anchor: "end", muted: true, size: 13 });
      c.text(424, 311, "2. TARGET", { anchor: "start", accent: true, bold: true });
      c.text(376, 115, "3. BUBBLE", { anchor: "start", accent: true, bold: true });
      c.text(376, 246, "going up", { anchor: "start", muted: true, size: 13 });
    },
  ],

  "rendering-pipeline": [
    760,
    270,
    "HTML becomes the DOM and CSS becomes the CSSOM; together they form the render tree, then layout, paint and composite",
    (c) => {
      c.box(20, 30, 130, 56, "DOM tree", ["from HTML"]);
      c.box(20, 140, 130, 56, "CSSOM", ["from CSS"]);
      c.path("M150 58C185 58 185 113 208 113");
      c.path("M150 168C185 168 185 113 208 113", { head: false });
      c.box(210, 70, 130, 86, "Render tree", ["visible nodes", "+ styles"], { size: 12 });
      c.arrow(340, 113, 354, 113);
      c.box(356, 70, 118, 86, "Layout", ["geometry:", "x, y, w, h"], { hi: true, size: 12 });
      c.arrow(474, 113, 488, 113);
      c.box(490, 70, 110, 86, "Paint", ["pixels, per", "layer"], { hi: true, size: 12 });
      c.arrow(600, 113, 614, 113);
      c.box(616, 70, 124, 86, "Composite", ["layers to", "screen (GPU)"], { hi: true, size: 12 });
      c.path("M415 158V214H678V158", { head: false, dashed: true });
      c.text(546, 240, "each frame has about 16.7 ms at 60 Hz", { muted: true, size: 13 });
    },
  ],

  "bundler-pipeline": [
    760,
    230,
    "A bundler resolves imports from the entry file, builds a module graph, transforms, tree-shakes, splits, minifies and hashes",
    (c) => {
      const top = [["entry.js"], ["Resolve", "imports"], ["Module", "graph"], ["Transform", "TS / JSX / CSS"]];
      const bottom = [["Hash", "file names"], ["Minify"], ["Split", "chunks"], ["Tree-shake", "unused exports"]];
      top.forEach(([title, ...lines], i) => {
        c.box(20 + i * 190, 20, 150, 70, title, lines, { size: 12, hi: i === 0 });
        if (i < 3) c.arrow(170 + i * 190, 55, 208 + i * 190, 55);
      });
      c.arrow(665, 90, 665, 138);
      bottom.forEach(([title, ...lines], i) => {
        c.box(20 + i * 190, 140, 150, 70, title, lines, { size: 12 });
        if (i > 0) c.arrow(18 + i * 190, 175, 172 + (i - 1) * 190, 175);
      });
    },
  ],
};

mkdirSync(OUT, { recursive: true });
for (const [name, [width, height, label, draw]] of Object.entries(diagrams)) {
  const c = canvas(name, width, height, label);
  draw(c);
  c.save();
}
console.log(`✓ drew ${Object.keys(diagrams).length} diagrams into public/diagrams`);
