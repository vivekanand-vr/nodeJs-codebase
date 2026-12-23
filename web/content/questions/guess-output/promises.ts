import { bank } from "./define.ts";

const { q, list } = bank("promises", "promises");

q(
  1,
  `Promise.resolve(1)
  .then((v) => v + 1)
  .then((v) => console.log(v));`,
  "2",
  ["1", "undefined", "Promise { 2 }"],
  "A value returned from `then` becomes the input of the next `then`.",
);

q(
  1,
  `Promise.reject(new Error("boom"))
  .catch((e) => console.log(e.message));`,
  "boom",
  ["Error: boom", "undefined", "Error"],
  "`catch` handles the rejection, and `e.message` is the text passed to the `Error`.",
);

q(
  1,
  `Promise.resolve("a")
  .finally(() => console.log("done"))
  .then((v) => console.log(v));`,
  "done\na",
  ["a\ndone", "done\nundefined", "done"],
  "`finally` runs either way and passes the original value along; its own return value is ignored.",
);

q(
  1,
  `async function f() { return 7; }
console.log(f() instanceof Promise);
f().then(console.log);`,
  "true\n7",
  ["false\n7", "true\nundefined", "7\ntrue"],
  "An `async` function always returns a promise, even if you return a plain value.",
);

q(
  1,
  `new Promise((resolve, reject) => {
  resolve("first");
  reject(new Error("second"));
  resolve("third");
}).then(console.log);`,
  "first",
  ["second", "third", "first\nthird"],
  "A promise settles only once. Later calls to `resolve` or `reject` are ignored.",
);

q(
  2,
  `Promise.resolve()
  .then(() => { throw new Error("x"); })
  .then(() => console.log("skipped"))
  .catch((e) => console.log("caught", e.message))
  .then(() => console.log("after"));`,
  "caught x\nafter",
  ["skipped\ncaught x", "caught x", "caught x\nskipped\nafter"],
  "A throw skips `then` handlers until a `catch`. After catching, the chain is healthy again, so the last `then` runs.",
);

q(
  2,
  `Promise.all([1, Promise.resolve(2), new Promise((r) => setTimeout(() => r(3), 5))])
  .then((v) => console.log(v));`,
  "[ 1, 2, 3 ]",
  ["[ 1, 2 ]", "[ 3, 2, 1 ]", "[ 1, 2, Promise { 3 } ]"],
  "`Promise.all` waits for every item, accepts plain values, and keeps the input order.",
);

q(
  2,
  `Promise.all([Promise.resolve(1), Promise.reject(new Error("no")), Promise.resolve(3)])
  .then(console.log)
  .catch((e) => console.log("failed:", e.message));`,
  "failed: no",
  ["[ 1, undefined, 3 ]", "failed: no\n[ 1, 3 ]", "[ 1, 3 ]"],
  "`Promise.all` rejects as soon as any input rejects, and the other results are lost.",
);

q(
  2,
  `Promise.allSettled([Promise.resolve(1), Promise.reject("no")])
  .then((r) => console.log(r.map((x) => x.status).join()));`,
  "fulfilled,rejected",
  ["fulfilled,fulfilled", "1,no", "resolved,rejected"],
  "`allSettled` never rejects. It reports an object with `status` of `fulfilled` or `rejected` for every input.",
);

q(
  2,
  `Promise.race([
  new Promise((r) => setTimeout(() => r("slow"), 20)),
  new Promise((r) => setTimeout(() => r("fast"), 5)),
]).then(console.log);`,
  "fast",
  ["slow", "slow\nfast", "[ 'fast', 'slow' ]"],
  "`Promise.race` settles with whichever input settles first.",
);

q(
  2,
  `async function f() {
  try {
    await Promise.reject(new Error("bad"));
  } catch (e) {
    return "recovered";
  } finally {
    console.log("cleanup");
  }
}
f().then(console.log);`,
  "cleanup\nrecovered",
  ["recovered\ncleanup", "cleanup", "bad\ncleanup"],
  "`finally` runs before the function's returned value is delivered to the caller.",
);

q(
  2,
  `Promise.any([Promise.reject(1), Promise.resolve(2), Promise.resolve(3)])
  .then(console.log);`,
  "2",
  ["1", "3", "[ 2, 3 ]"],
  "`Promise.any` fulfills with the first fulfilled input and ignores rejections (it rejects only if all of them reject).",
);

q(
  3,
  `Promise.resolve(1)
  .then(2)
  .then((v) => console.log(v));`,
  "1",
  ["2", "undefined", "TypeError"],
  "`then` ignores arguments that are not functions and passes the value through. The `2` is skipped.",
);

q(
  3,
  `const p = new Promise((resolve) => resolve(Promise.resolve("inner")));
p.then(console.log);
console.log(p instanceof Promise);`,
  "true\ninner",
  ["inner\ntrue", "true\nPromise { 'inner' }", "true"],
  'Resolving with a promise makes the outer promise follow it, so its value is `"inner"`, delivered later.',
);

q(
  3,
  `async function a() { throw new Error("a failed"); }
async function b() {
  try { return a(); } catch { return "caught in b"; }
}
b().then(console.log, (e) => console.log("rejected:", e.message));`,
  "rejected: a failed",
  ["caught in b", "rejected: undefined", "a failed"],
  "`return a()` hands back the promise without awaiting it, so the `try` block finishes normally and the rejection bypasses the `catch`. `return await a()` would be caught.",
);

q(
  3,
  `Promise.reject(new Error("x"))
  .finally(() => console.log("f"))
  .catch((e) => console.log("c", e.message));`,
  "f\nc x",
  ["c x\nf", "f", "f\nc undefined"],
  "`finally` runs, then passes the rejection on unchanged, so the next `catch` still receives it.",
);

q(
  3,
  `const wait = (ms, v) => new Promise((r) => setTimeout(() => { console.log("done", v); r(v); }, ms));
async function run() {
  const a = wait(20, "a");
  const b = wait(10, "b");
  return (await a) + (await b);
}
run().then(console.log);`,
  "done b\ndone a\nab",
  ["done a\ndone b\nab", "done b\ndone a\nba", "done a\ndone b\nba"],
  "Both timers start before the first `await`, so they run in parallel and `b` finishes first. The results are still combined in the order written: `a` then `b`.",
);

/* ── Phase 6 ── */

q(
  1,
  'new Promise((res) => res("x")).then((v) => console.log(v + "!"));',
  "x!",
  ["x", "undefined!", "!"],
  "`then` receives the resolved value.",
);
q(
  2,
  'Promise.reject("e").then(() => console.log("ok"), (r) => console.log("bad", r));',
  "bad e",
  ["ok", "bad", "e"],
  "The second argument handles the rejection.",
);
q(
  2,
  "Promise.resolve(1)\n  .finally(() => 2)\n  .then((v) => console.log(v));",
  "1",
  ["2", "undefined", "3"],
  "`finally` does not change the value.",
);
q(
  2,
  'Promise.all([]).then((v) => console.log(v.length, "done"));',
  "0 done",
  ["done", "undefined done", "1 done"],
  "An empty list fulfils with an empty array.",
);
q(
  3,
  "Promise.reject(1)\n  .catch((e) => Promise.reject(e + 1))\n  .catch((e) => console.log(e));",
  "2",
  ["1", "undefined", "3"],
  "A returned rejected promise continues the failure path.",
);

export default list;
