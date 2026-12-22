import { bank } from "./define.ts";

const { q, list } = bank("event-loop", "loop");
const ORDER = ["order"];

q(
  1,
  `console.log("A");
setTimeout(() => console.log("B"), 0);
console.log("C");`,
  "A\nC\nB",
  ["A\nB\nC", "B\nA\nC", "C\nA\nB"],
  "Synchronous code always finishes first. The timer callback waits in the task queue until the call stack is empty, even with a `0` delay.",
  ORDER,
);

q(
  1,
  `setTimeout(() => console.log("timeout"), 0);
Promise.resolve().then(() => console.log("promise"));`,
  "promise\ntimeout",
  ["timeout\npromise", "promise", "timeout"],
  "Promise callbacks are microtasks, and they all run before the next timer task.",
  ORDER,
);

q(
  1,
  `console.log(1);
Promise.resolve().then(() => console.log(2));
console.log(3);`,
  "1\n3\n2",
  ["1\n2\n3", "2\n1\n3", "3\n1\n2"],
  "`then` callbacks never run synchronously. They wait until the current script finishes.",
  ORDER,
);

q(
  1,
  `setTimeout(() => console.log("slow"), 20);
setTimeout(() => console.log("fast"), 10);
console.log("start");`,
  "start\nfast\nslow",
  ["start\nslow\nfast", "fast\nslow\nstart", "slow\nfast\nstart"],
  "Timers fire in order of their delay, not the order they were created, and only after the synchronous code is done.",
  ORDER,
);

q(
  1,
  `queueMicrotask(() => console.log("micro"));
console.log("sync");`,
  "sync\nmicro",
  ["micro\nsync", "sync", "micro"],
  "`queueMicrotask` schedules work for after the current script, but before any timer.",
  ORDER,
);

q(
  2,
  `setTimeout(() => console.log(1), 0);
Promise.resolve().then(() => console.log(2));
queueMicrotask(() => console.log(3));
console.log(4);`,
  "4\n2\n3\n1",
  ["4\n1\n2\n3", "1\n2\n3\n4", "4\n3\n2\n1"],
  "Sync `4` first. Then the microtask queue drains in the order things were queued (`2`, `3`). Only then does the timer run.",
  ORDER,
);

q(
  2,
  `Promise.resolve()
  .then(() => console.log("a"))
  .then(() => console.log("b"));
Promise.resolve().then(() => console.log("c"));`,
  "a\nc\nb",
  ["a\nb\nc", "c\na\nb", "a\nc"],
  "Both first `then` callbacks are queued right away (`a`, `c`). `b` is only queued after `a` finishes, so it goes behind `c`.",
  ORDER,
);

q(
  2,
  `async function f() {
  console.log("f start");
  await null;
  console.log("f end");
}
f();
console.log("after");`,
  "f start\nafter\nf end",
  ["f start\nf end\nafter", "after\nf start\nf end", "f start\nafter"],
  "An `async` function runs synchronously up to its first `await`. The rest continues later as a microtask.",
  ORDER,
);

q(
  2,
  `setTimeout(() => console.log("t1"), 0);
setTimeout(() => {
  console.log("t2");
  Promise.resolve().then(() => console.log("m"));
}, 0);
setTimeout(() => console.log("t3"), 0);`,
  "t1\nt2\nm\nt3",
  ["t1\nt2\nt3\nm", "t1\nm\nt2\nt3", "m\nt1\nt2\nt3"],
  "After each task, the microtask queue is drained. The microtask `m` created in `t2` runs before the next timer `t3`.",
  ORDER,
);

q(
  2,
  `console.log("1");
new Promise((resolve) => {
  console.log("2");
  resolve();
}).then(() => console.log("3"));
console.log("4");`,
  "1\n2\n4\n3",
  ["1\n2\n3\n4", "1\n4\n2\n3", "2\n1\n4\n3"],
  "The executor function of a Promise runs synchronously. Only the `then` callback is deferred.",
  ORDER,
);

q(
  2,
  `const t = setTimeout(() => console.log("never"), 0);
clearTimeout(t);
setTimeout(() => console.log("ran"), 0);`,
  "ran",
  ["never\nran", "never", "ran\nnever"],
  "`clearTimeout` removes the pending timer, so only the second callback runs.",
);

q(
  2,
  `setTimeout(() => console.log("T"), 0);
(async () => {
  console.log("a");
  await Promise.resolve();
  console.log("b");
})();
console.log("c");`,
  "a\nc\nb\nT",
  ["a\nb\nc\nT", "T\na\nc\nb", "a\nc\nT\nb"],
  "`a` and `c` are synchronous. `b` is a microtask and the timer is a later task, so the order is a, c, b, T.",
  ORDER,
);

q(
  3,
  `Promise.resolve().then(() => {
  console.log("p1");
  setTimeout(() => console.log("timer"), 0);
  Promise.resolve().then(() => console.log("p2"));
});
setTimeout(() => console.log("outer timer"), 0);`,
  "p1\np2\nouter timer\ntimer",
  ["p1\nouter timer\ntimer\np2", "p1\np2\ntimer\nouter timer", "outer timer\np1\np2\ntimer"],
  "The first microtask logs `p1` and queues another microtask (`p2`), which runs in the same drain. The timers then run in the order they were registered: the outer one first.",
  ORDER,
);

q(
  3,
  `async function a() { console.log(1); await b(); console.log(2); }
async function b() { console.log(3); }
a();
Promise.resolve().then(() => console.log(4));
console.log(5);`,
  "1\n3\n5\n2\n4",
  ["1\n3\n2\n5\n4", "1\n3\n5\n4\n2", "1\n5\n3\n2\n4"],
  "`a` and `b` run synchronously until `await`. `await b()` waits for an already resolved promise, so the continuation (`2`) is queued before the `then` (`4`).",
  ORDER,
);

q(
  3,
  `let i = 0;
function tick() {
  if (i++ < 2) Promise.resolve().then(tick);
  console.log("micro", i);
}
setTimeout(() => console.log("timer"), 0);
tick();`,
  "micro 1\nmicro 2\nmicro 3\ntimer",
  ["micro 1\ntimer\nmicro 2\nmicro 3", "timer\nmicro 1\nmicro 2\nmicro 3", "micro 3\nmicro 3\nmicro 3\ntimer"],
  "Microtasks that queue more microtasks keep running before any timer gets a turn. Each call logs the current value of `i`.",
  ORDER,
);

q(
  3,
  `const log = [];
const p = Promise.resolve();
p.then(() => log.push("1"));
p.then(() => log.push("2"));
log.push("sync");
Promise.resolve().then(() => console.log(log.join()));`,
  "sync,1,2",
  ["1,2,sync", "sync", "sync,2,1"],
  "Callbacks on the same promise run in the order they were added, after the sync push. The final `then` is queued last, so it sees them all.",
  ORDER,
);

/* ── Phase 6 ── */

q(
  1,
  'setTimeout(() => console.log("t"), 0);\nconsole.log("s");',
  "s\nt",
  ["t\ns", "s", "t"],
  "Timers wait for the stack to empty.",
);
q(
  2,
  'queueMicrotask(() => console.log("m"));\nPromise.resolve().then(() => console.log("p"));\nconsole.log("s");',
  "s\nm\np",
  ["s\np\nm", "m\np\ns", "s\nm"],
  "Both are microtasks and run in the order queued.",
);
q(
  2,
  'setTimeout(() => console.log("b"), 5);\nsetTimeout(() => {\n  console.log("a");\n  Promise.resolve().then(() => console.log("m"));\n}, 0);',
  "a\nm\nb",
  ["a\nb\nm", "b\na\nm", "m\na\nb"],
  "The microtask runs right after the task that queued it.",
);
q(
  3,
  "async function f() {\n  console.log(1);\n  await new Promise((r) => { console.log(2); r(); });\n  console.log(3);\n}\nf();\nconsole.log(4);",
  "1\n2\n4\n3",
  ["1\n4\n2\n3", "1\n2\n3\n4", "4\n1\n2\n3"],
  "The executor runs synchronously; only the rest of `f` is deferred.",
);
q(
  3,
  'Promise.resolve().then(() => console.log("a")).then(() => console.log("b"));\nPromise.resolve().then(() => console.log("c")).then(() => console.log("d"));',
  "a\nc\nb\nd",
  ["a\nb\nc\nd", "c\na\nd\nb", "a\nc\nd\nb"],
  "Chains advance one microtask at a time, alternating.",
);

export default list;
