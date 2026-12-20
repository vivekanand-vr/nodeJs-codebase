/*
 * ============================================================
 *  CH 08 - Error Handling: try / catch / finally & Custom Errors
 * ============================================================
 *
 *  THEORY:
 *  -------
 *  When something goes wrong, JS THROWS a value (usually an Error
 *  object). Execution unwinds the call stack until a `catch` handles
 *  it. If nothing catches it → uncaught exception (Node prints the
 *  stack and exits; browsers log it to the console).
 *
 *  BUILT-IN ERROR TYPES:
 *  ┌────────────────┬────────────────────────────────────────────┐
 *  │ Error          │ generic base class                         │
 *  │ TypeError      │ wrong type: calling non-function, null.x   │
 *  │ ReferenceError │ unknown variable / TDZ access              │
 *  │ SyntaxError    │ invalid code / JSON.parse("{bad")          │
 *  │ RangeError     │ value out of range: new Array(-1)          │
 *  │ URIError       │ decodeURIComponent("%")                    │
 *  │ AggregateError │ many errors at once (Promise.any)          │
 *  └────────────────┴────────────────────────────────────────────┘
 *
 *  ERROR OBJECT ANATOMY: name, message, stack, cause (ES2022)
 *
 *  KEY POINTS:
 *  -----------
 *  - Always throw Error objects (not strings) → you get a stack trace.
 *  - finally ALWAYS runs — even after return. A return inside finally
 *    OVERRIDES the try/catch return (avoid it!).
 *  - try/catch only catches SYNCHRONOUS errors. For async code use
 *    await inside try, or .catch() on promises.
 *  - Use `cause` to wrap low-level errors without losing them.
 *  - Backend: distinguish OPERATIONAL errors (bad input, network down —
 *    handle them) from PROGRAMMER errors (bugs — crash & fix).
 * ============================================================
 */

// ─── 1. BASIC try / catch / finally ──────────────────────────

try {
  const data = JSON.parse("{ invalid json }");
  console.log(data);
} catch (err) {
  console.log(err.name);        // Output: SyntaxError
} finally {
  console.log("cleanup runs");  // Output: cleanup runs
}

// ─── 2. THROWING ERRORS ──────────────────────────────────────

function divide(a, b) {
  if (typeof a !== "number" || typeof b !== "number") {
    throw new TypeError("Arguments must be numbers");
  }
  if (b === 0) throw new RangeError("Division by zero");
  return a / b;
}

for (const args of [[10, 2], [1, 0], ["1", 2]]) {
  try {
    console.log(divide(...args));
  } catch (e) {
    console.log(`${e.name}: ${e.message}`);
  }
}
// Output: 5
//         RangeError: Division by zero
//         TypeError: Arguments must be numbers

// ─── 3. OPTIONAL CATCH BINDING (ES2019) ──────────────────────

function isValidJson(str) {
  try {
    JSON.parse(str);
    return true;
  } catch {          // no (err) needed
    return false;
  }
}
console.log(isValidJson('{"a":1}'), isValidJson("nope")); // Output: true false

// ─── 4. finally AND return ───────────────────────────────────

function order() {
  try {
    return "from try";
  } finally {
    console.log("finally still runs"); // Output: finally still runs
  }
}
console.log(order()); // Output: from try

function overridden() {
  try {
    return "try";
  } finally {
    // eslint-disable-next-line no-unsafe-finally
    return "finally"; // ⚠️ swallows the try's return (and any thrown error!)
  }
}
console.log(overridden()); // Output: finally

// ─── 5. CUSTOM ERROR CLASSES ─────────────────────────────────

class AppError extends Error {
  constructor(message, { statusCode = 500, cause } = {}) {
    super(message, { cause });
    this.name = this.constructor.name; // "NotFoundError", etc.
    this.statusCode = statusCode;
    this.isOperational = true;
  }
}
class NotFoundError extends AppError {
  constructor(resource) {
    super(`${resource} not found`, { statusCode: 404 });
  }
}
class ValidationError extends AppError {
  constructor(fields) {
    super("Validation failed", { statusCode: 400 });
    this.fields = fields;
  }
}

try {
  throw new NotFoundError("User");
} catch (e) {
  console.log(e instanceof NotFoundError, e instanceof AppError, e instanceof Error);
  // Output: true true true
  console.log(e.name, e.statusCode, e.message); // Output: NotFoundError 404 User not found
}

// ─── 6. HANDLING BY TYPE ─────────────────────────────────────

function toHttpResponse(err) {
  if (err instanceof ValidationError) return { status: 400, body: err.fields };
  if (err instanceof AppError) return { status: err.statusCode, body: err.message };
  return { status: 500, body: "Internal Server Error" }; // never leak internals
}
console.log(toHttpResponse(new ValidationError({ email: "required" })));
// Output: { status: 400, body: { email: 'required' } }
console.log(toHttpResponse(new Error("db password is wrong")));
// Output: { status: 500, body: 'Internal Server Error' }

// ─── 7. ERROR CAUSE — WRAP WITHOUT LOSING CONTEXT ────────────

function readConfig() {
  try {
    JSON.parse("{oops");
  } catch (err) {
    throw new Error("Failed to load config", { cause: err });
  }
}
try {
  readConfig();
} catch (e) {
  console.log(e.message, "<-", e.cause.name); // Output: Failed to load config <- SyntaxError
}

// ─── 8. RETHROWING ───────────────────────────────────────────

function parseAge(input) {
  try {
    const n = Number.parseInt(input, 10);
    if (Number.isNaN(n)) throw new ValidationError({ age: "must be a number" });
    return n;
  } catch (e) {
    if (e instanceof ValidationError) return 0; // handle what we understand...
    throw e;                                    // ...rethrow the rest
  }
}
console.log(parseAge("abc")); // Output: 0

// ─── 9. ASYNC ERRORS ─────────────────────────────────────────

// try/catch does NOT catch errors thrown later in a callback:
try {
  setTimeout(() => {
    try {
      throw new Error("late");
    } catch (e) {
      console.log("caught inside the callback:", e.message);
    }
  }, 0);
} catch {
  console.log("never runs");
}
// Output (later): caught inside the callback: late

// With async/await, try/catch works naturally:
async function fetchUser() {
  throw new NotFoundError("User");
}
(async () => {
  try {
    await fetchUser();
  } catch (e) {
    console.log("async caught:", e.name); // Output (later): async caught: NotFoundError
  }
})();

// ─── 10. GLOBAL SAFETY NETS (Node.js) ────────────────────────

// Log, then exit — the process may be in an unknown state.
// process.on("uncaughtException", (err) => { logger.fatal(err); process.exit(1); });
// process.on("unhandledRejection", (reason) => { throw reason; });
// Browser equivalents: window.onerror, window.addEventListener("unhandledrejection", ...)
