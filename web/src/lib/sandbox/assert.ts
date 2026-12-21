/** The `assert` object challenge tests use — a small, strict subset of node:assert. */
import { inspect } from "./format.ts";

export class AssertionError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AssertionError";
  }
}

const show = (v: unknown) => inspect(v, { depth: 4, breakLength: Infinity });

function fail(message: string | undefined, fallback: string): never {
  throw new AssertionError(message ?? fallback);
}

export function isDeepStrictEqual(a: unknown, b: unknown, seen = new Map<object, object>()): boolean {
  if (Object.is(a, b)) return true;
  if (typeof a !== "object" || typeof b !== "object" || a === null || b === null) return false;
  if (Object.getPrototypeOf(a) !== Object.getPrototypeOf(b)) return false;
  if (seen.get(a) === b) return true;
  seen.set(a, b);
  if (a instanceof Date) return a.getTime() === (b as Date).getTime();
  if (a instanceof RegExp) return String(a) === String(b);
  if (a instanceof Error && (a.message !== (b as Error).message || a.name !== (b as Error).name)) return false;
  if (a instanceof Map) {
    const bm = b as Map<unknown, unknown>;
    if (a.size !== bm.size) return false;
    for (const [k, v] of a) if (!bm.has(k) || !isDeepStrictEqual(v, bm.get(k), seen)) return false;
    return true;
  }
  if (a instanceof Set) {
    const bs = b as Set<unknown>;
    if (a.size !== bs.size) return false;
    outer: for (const v of a) {
      if (bs.has(v)) continue;
      for (const w of bs) if (isDeepStrictEqual(v, w, seen)) continue outer;
      return false;
    }
    return true;
  }
  if (Array.isArray(a) && a.length !== (b as unknown[]).length) return false;
  const ka = Reflect.ownKeys(a).filter((k) => Object.prototype.propertyIsEnumerable.call(a, k));
  const kb = Reflect.ownKeys(b).filter((k) => Object.prototype.propertyIsEnumerable.call(b, k));
  if (ka.length !== kb.length) return false;
  for (const k of ka) {
    if (!Object.prototype.propertyIsEnumerable.call(b, k)) return false;
    if (!isDeepStrictEqual((a as Record<PropertyKey, unknown>)[k], (b as Record<PropertyKey, unknown>)[k], seen))
      return false;
  }
  return true;
}

type ErrorMatcher = RegExp | string | (new (...args: never[]) => Error) | ((err: unknown) => boolean);

function matchesError(err: unknown, expected: ErrorMatcher | undefined): string | null {
  if (expected === undefined) return null;
  const message = err instanceof Error ? err.message : String(err);
  if (typeof expected === "string") {
    return message.includes(expected)
      ? null
      : `Expected the error message to include ${show(expected)}, got ${show(message)}`;
  }
  if (expected instanceof RegExp) {
    return expected.test(message) ? null : `Expected the error message to match ${expected}, got ${show(message)}`;
  }
  if (expected.prototype instanceof Error || expected === Error) {
    return err instanceof (expected as new () => Error)
      ? null
      : `Expected a ${(expected as (...args: never[]) => unknown).name}, got ${err instanceof Error ? err.name : show(err)}`;
  }
  return (expected as (e: unknown) => boolean)(err) ? null : "The thrown error did not pass the check";
}

function assert(value: unknown, message?: string): asserts value {
  if (!value) fail(message, `Expected a truthy value, got ${show(value)}`);
}

assert.ok = assert;
assert.equal = (actual: unknown, expected: unknown, message?: string) => {
  if (!Object.is(actual, expected) && !(actual === expected)) {
    fail(message, `Expected ${show(expected)}, got ${show(actual)}`);
  }
};
assert.notEqual = (actual: unknown, expected: unknown, message?: string) => {
  if (Object.is(actual, expected)) fail(message, `Expected a value other than ${show(expected)}`);
};
assert.deepEqual = (actual: unknown, expected: unknown, message?: string) => {
  if (!isDeepStrictEqual(actual, expected)) fail(message, `Expected ${show(expected)}, got ${show(actual)}`);
};
assert.notDeepEqual = (actual: unknown, expected: unknown, message?: string) => {
  if (isDeepStrictEqual(actual, expected)) fail(message, `Expected something other than ${show(expected)}`);
};
assert.match = (actual: string, regex: RegExp, message?: string) => {
  if (typeof actual !== "string" || !regex.test(actual)) fail(message, `Expected ${show(actual)} to match ${regex}`);
};
assert.throws = (fn: () => unknown, expected?: ErrorMatcher, message?: string) => {
  try {
    fn();
  } catch (err) {
    const problem = matchesError(err, expected);
    if (problem) fail(message, problem);
    return;
  }
  fail(message, "Expected the function to throw");
};
assert.doesNotThrow = (fn: () => unknown, message?: string) => {
  try {
    fn();
  } catch (err) {
    fail(message, `Expected no error, got ${err instanceof Error ? `${err.name}: ${err.message}` : show(err)}`);
  }
};
assert.rejects = async (
  target: Promise<unknown> | (() => Promise<unknown>),
  expected?: ErrorMatcher,
  message?: string,
) => {
  try {
    await (typeof target === "function" ? target() : target);
  } catch (err) {
    const problem = matchesError(err, expected);
    if (problem) fail(message, problem);
    return;
  }
  fail(message, "Expected the promise to reject");
};
assert.fail = (message = "Failed") => fail(message, message);

export type Assert = typeof assert;
export { assert };
