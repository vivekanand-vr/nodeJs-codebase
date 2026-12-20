/**
 * Self-host Monaco: copy monaco-editor's prebuilt AMD bundle to public/monaco/vs so the editor
 * loads from our own origin (GitHub Pages) rather than a CDN. Skips the copy when up to date.
 */
import { cpSync, existsSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const web = join(dirname(fileURLToPath(import.meta.url)), "..");
const pkgDir = join(web, "node_modules", "monaco-editor"); // its "exports" hide package.json
const { version } = JSON.parse(readFileSync(join(pkgDir, "package.json"), "utf8"));
const dest = join(web, "public", "monaco");
const stamp = join(dest, "VERSION");

if (existsSync(stamp) && readFileSync(stamp, "utf8").trim() === version) {
  console.log(`✓ monaco ${version} already in public/monaco`);
} else {
  rmSync(dest, { recursive: true, force: true });
  cpSync(join(pkgDir, "min", "vs"), join(dest, "vs"), { recursive: true });
  writeFileSync(stamp, `${version}\n`);
  console.log(`✓ copied monaco ${version} → public/monaco/vs`);
}
