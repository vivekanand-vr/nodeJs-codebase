/*
 * ============================================================
 *  CH 07 - Well-Known Symbols: Customising Built-in Behaviour
 * ============================================================
 *
 *  THEORY:
 *  -------
 *  Well-known symbols are static properties of `Symbol` that the
 *  language itself looks up to decide how objects behave. Defining
 *  them on your objects/classes "plugs into" built-in syntax.
 *
 *  ┌────────────────────────────┬──────────────────────────────────────┐
 *  │ Symbol                     │ Used by                              │
 *  ├────────────────────────────┼──────────────────────────────────────┤
 *  │ Symbol.iterator            │ for...of, spread, destructuring,     │
 *  │                            │ Array.from, Promise.all, new Map(it) │
 *  │ Symbol.asyncIterator       │ for await...of                       │
 *  │ Symbol.toPrimitive         │ +obj, `${obj}`, obj + 1, comparisons │
 *  │ Symbol.toStringTag         │ Object.prototype.toString            │
 *  │ Symbol.hasInstance         │ instanceof                           │
 *  │ Symbol.species             │ which constructor map/filter create  │
 *  │ Symbol.isConcatSpreadable  │ Array.prototype.concat               │
 *  │ Symbol.match/replace/split │ String methods with custom matchers  │
 *  │ Symbol.unscopables         │ `with` statement (legacy)            │
 *  │ Symbol.dispose(/async)     │ `using` declarations (newer runtimes)│
 *  └────────────────────────────┴──────────────────────────────────────┘
 *
 *  KEY POINTS:
 *  -----------
 *  - Node's console uses util.inspect.custom to customise logging.
 *  - Prefer Symbol.toPrimitive over valueOf/toString pairs.
 * ============================================================
 */

// ─── 1. Symbol.iterator — MAKE ANY OBJECT ITERABLE ───────────

class Playlist {
  #songs = [];
  add(...songs) {
    this.#songs.push(...songs);
    return this;
  }
  *[Symbol.iterator]() {
    yield* this.#songs;
  }
}
const pl = new Playlist().add("Intro", "Verse", "Outro");
console.log([...pl]);                 // Output: [ 'Intro', 'Verse', 'Outro' ]
const [opening] = pl;
console.log(opening);                 // Output: Intro
console.log(new Set(pl).size);        // Output: 3

// Iterator with return() for cleanup on break
const resource = {
  [Symbol.iterator]() {
    let i = 0;
    return {
      next: () => ({ value: i++, done: i > 5 }),
      return: () => {
        console.log("iterator closed early");
        return { done: true };
      },
    };
  },
};
for (const v of resource) if (v === 1) break; // Output: iterator closed early

// ─── 2. Symbol.asyncIterator ─────────────────────────────────

const feed = {
  async *[Symbol.asyncIterator]() {
    yield "post-1";
    yield "post-2";
  },
};
(async () => {
  for await (const post of feed) console.log("async:", post);
  // Output (async): async: post-1 / async: post-2
})();

// ─── 3. Symbol.toPrimitive ───────────────────────────────────

class Duration {
  constructor(seconds) {
    this.seconds = seconds;
  }
  [Symbol.toPrimitive](hint) {
    if (hint === "number") return this.seconds;
    if (hint === "string") return `${Math.floor(this.seconds / 60)}m ${this.seconds % 60}s`;
    return this.seconds; // "default" (used by + and ==)
  }
}
const d = new Duration(125);
console.log(`${d}`);           // Output: 2m 5s
console.log(d * 2);            // Output: 250
console.log(d + 5);            // Output: 130
console.log(d > 100);          // Output: true
console.log(String(d));        // Output: 2m 5s

// ─── 4. Symbol.toStringTag ───────────────────────────────────

class HttpRequest {
  get [Symbol.toStringTag]() {
    return "HttpRequest";
  }
}
console.log(Object.prototype.toString.call(new HttpRequest())); // Output: [object HttpRequest]
console.log(String(new HttpRequest()));                          // Output: [object HttpRequest]

// ─── 5. Symbol.hasInstance — DUCK-TYPED instanceof ───────────

class Thenable {
  static [Symbol.hasInstance](obj) {
    return obj != null && typeof obj.then === "function";
  }
}
console.log(Promise.resolve() instanceof Thenable); // Output: true
console.log({ then() {} } instanceof Thenable);     // Output: true
console.log({} instanceof Thenable);                // Output: false

// ─── 6. Symbol.species — CONTROL DERIVED CONSTRUCTORS ────────

class TrackedArray extends Array {
  static get [Symbol.species]() {
    return Array; // map/filter return plain Arrays, not TrackedArray
  }
}
const ta = TrackedArray.from([1, 2, 3]);
const mapped = ta.map((x) => x * 2);
console.log(ta instanceof TrackedArray, mapped instanceof TrackedArray); // Output: true false

// ─── 7. Symbol.isConcatSpreadable ────────────────────────────

const arrayLike = { 0: "x", 1: "y", length: 2, [Symbol.isConcatSpreadable]: true };
console.log(["a"].concat(arrayLike)); // Output: [ 'a', 'x', 'y' ]
const noSpread = [1, 2];
noSpread[Symbol.isConcatSpreadable] = false;
console.log([0].concat(noSpread).length); // Output: 2 (array added as ONE element)

// ─── 8. Symbol.split / Symbol.replace — CUSTOM MATCHERS ──────

const csvSplitter = {
  [Symbol.split](str) {
    return str.split(",").map((s) => s.trim());
  },
};
console.log("a , b,  c".split(csvSplitter)); // Output: [ 'a', 'b', 'c' ]

const censor = {
  [Symbol.replace](str, replacement) {
    return str.replace(/darn|heck/gi, replacement);
  },
};
console.log("Oh heck, darn it".replace(censor, "***")); // Output: Oh ***, *** it

// ─── 9. NODE: util.inspect.custom ────────────────────────────

const util = require("node:util");
class Secret {
  constructor(value) {
    this.value = value;
  }
  [util.inspect.custom]() {
    return "Secret(<redacted>)";
  }
}
console.log(new Secret("p@ssw0rd")); // Output: Secret(<redacted>)

// ─── 10. Symbol.dispose (explicit resource management) ───────

class TempFile {
  constructor(name) {
    this.name = name;
    console.log(`open ${name}`);
  }
  [Symbol.dispose]() {
    console.log(`close ${this.name}`);
  }
}
// With `using` support:  { using f = new TempFile("a.tmp"); }  → auto close
// Manual equivalent:
const f = new TempFile("a.tmp"); // Output: open a.tmp
try {
  /* work with f */
} finally {
  f[Symbol.dispose](); // Output: close a.tmp
}
