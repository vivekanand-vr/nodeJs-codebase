// Works around a Next.js 16 static-export bug on Windows.
//
// `next build` writes one RSC file per route segment, named for the client router's
// prefetcher: `__next.learn.$d$moduleId.__PAGE__.txt`. The exporter builds that name by
// replacing "/" with "." in a path it got from the file system, so on Windows (where the
// path uses "\") it writes nested folders instead: `__next.learn/$d$moduleId/__PAGE__.txt`.
// The client then gets 404s and client-side navigation can stall on a blank page.
//
// This moves every nested segment file to its flat name. On Linux/macOS there is nothing to
// move, so it is a no-op there (CI and GitHub Pages builds are unaffected).
import { existsSync, readdirSync, renameSync, rmSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";

const out = process.argv[2] ?? "out";
if (!existsSync(out)) process.exit(0);

let moved = 0;
const walk = (dir) => {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (!statSync(path).isDirectory()) continue;
    if (name.startsWith("__next.")) flatten(dir, path);
    else walk(path);
  }
};
const flatten = (routeDir, segmentDir) => {
  const files = [];
  const collect = (d) =>
    readdirSync(d).forEach((n) => (statSync(join(d, n)).isDirectory() ? collect(join(d, n)) : files.push(join(d, n))));
  collect(segmentDir);
  for (const file of files) {
    const flat = relative(routeDir, file).split(sep).join(".");
    renameSync(file, join(routeDir, flat));
    moved++;
  }
  rmSync(segmentDir, { recursive: true, force: true });
};
walk(out);
if (moved) console.log(`fix-export-segments: flattened ${moved} segment files`);
