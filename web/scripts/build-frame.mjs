/** Bundle the preview iframe's script (src/lib/sandbox/dom/frame.ts) into public/sandbox/frame.js. */
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "rolldown";

const web = join(dirname(fileURLToPath(import.meta.url)), "..");
await build({
  input: join(web, "src/lib/sandbox/dom/frame.ts"),
  platform: "browser",
  output: { file: join(web, "public/sandbox/frame.js"), format: "iife", minify: true },
});
console.log("✓ bundled public/sandbox/frame.js");
