/** Which `require()` names the simulated Node runtime provides (shared with the build step). */
export const NODE_MODULES = [
  "assert",
  "assert/strict",
  "buffer",
  "crypto",
  "events",
  "express",
  "fs",
  "fs/promises",
  "http",
  "os",
  "path",
  "perf_hooks",
  "process",
  "stream",
  "stream/promises",
  "string_decoder",
  "timers",
  "timers/promises",
  "url",
  "util",
];

export const isNodeModule = (name: string) => NODE_MODULES.includes(name.replace(/^node:/, ""));
