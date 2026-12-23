/**
 * A browser port of the parts of Node's `util.inspect` / `util.format` that lesson code hits,
 * so sandbox output matches what the lessons' `// Output:` comments (and Node) print.
 * Follows lib/internal/util/inspect.js closely — see format.test.ts, which diffs it against
 * the real `util.inspect` for a few hundred values.
 *
 * Environment-agnostic: no DOM, no Node APIs. Runs in the sandbox worker and in Vitest.
 */

export interface InspectOptions {
  depth?: number | null;
  breakLength?: number;
  compact?: number;
  maxArrayLength?: number;
  maxStringLength?: number;
  /** Look up a promise's state (the browser has no synchronous way to read it). */
  promiseState?: (p: Promise<unknown>) => PromiseState | undefined;
  /** Render the stack frames under an error header (already formatted, e.g. "    at f (line 3)"). */
  errorFrames?: (err: Error) => string[];
}

export type PromiseState =
  { state: "pending" } | { state: "fulfilled"; value: unknown } | { state: "rejected"; reason: unknown };

interface Ctx {
  depth: number | null;
  breakLength: number;
  compact: number;
  maxArrayLength: number;
  maxStringLength: number;
  indentationLvl: number;
  currentDepth: number;
  seen: unknown[];
  circular?: Map<unknown, number>;
  budget: Record<number, number>;
  promiseState?: InspectOptions["promiseState"];
  errorFrames?: InspectOptions["errorFrames"];
}

const kObjectType = 0;
const kArrayType = 1;
const kArrayExtrasType = 2;

const keyStrRegExp = /^[a-zA-Z_][a-zA-Z_0-9]*$/;
const strEscapeSequencesRegExp = /[\x00-\x1f\x27\x5c\x7f-\x9f]/;
const strEscapeSequencesRegExpSingle = /[\x00-\x1f\x5c\x7f-\x9f]/;

// Escaped control characters (plus ' and \), as Node writes them.
const meta = [
  "\\x00", "\\x01", "\\x02", "\\x03", "\\x04", "\\x05", "\\x06", "\\x07",
  "\\b", "\\t", "\\n", "\\x0B", "\\f", "\\r", "\\x0E", "\\x0F",
  "\\x10", "\\x11", "\\x12", "\\x13", "\\x14", "\\x15", "\\x16", "\\x17",
  "\\x18", "\\x19", "\\x1A", "\\x1B", "\\x1C", "\\x1D", "\\x1E", "\\x1F",
]; // prettier-ignore

function escapeChar(code: number, quote: number): string | null {
  if (code < 32) return meta[code];
  if (code === quote) return "\\'";
  if (code === 92) return "\\\\";
  if (code >= 127 && code < 160) return `\\x${code.toString(16).toUpperCase()}`;
  return null;
}

// Node picks " when the string has ' but no "; and ` when it has both.
function addQuotes(str: string, quote: number) {
  if (quote === -1) return `"${str}"`;
  if (quote === -2) return `\`${str}\``;
  return `'${str}'`;
}

function quoteString(str: string): string {
  let test = strEscapeSequencesRegExp;
  let quote = 39;
  if (str.includes("'")) {
    if (!str.includes('"')) quote = -1;
    else if (!str.includes("`") && !str.includes("${")) quote = -2;
    if (quote !== 39) test = strEscapeSequencesRegExpSingle;
  }
  if (!test.test(str)) return addQuotes(str, quote);
  let result = "";
  for (let i = 0; i < str.length; i++) result += escapeChar(str.charCodeAt(i), quote) ?? str[i];
  return addQuotes(result, quote);
}

function formatNumber(n: number): string {
  return Object.is(n, -0) ? "-0" : `${n}`;
}

function formatSymbol(sym: symbol): string {
  return Symbol.prototype.toString.call(sym);
}

function formatPrimitive(value: unknown, ctx: Ctx): string {
  switch (typeof value) {
    case "string": {
      let trailer = "";
      let str = value;
      if (str.length > ctx.maxStringLength) {
        const remaining = str.length - ctx.maxStringLength;
        str = str.slice(0, ctx.maxStringLength);
        trailer = `... ${remaining} more character${remaining > 1 ? "s" : ""}`;
      }
      if (str.length > 16 && str.length > ctx.breakLength - ctx.indentationLvl - 4) {
        return (
          str
            .split(/(?<=\n)/)
            .map((line) => quoteString(line))
            .join(` +\n${" ".repeat(ctx.indentationLvl + 2)}`) + trailer
        );
      }
      return quoteString(str) + trailer;
    }
    case "number":
      return formatNumber(value);
    case "bigint":
      return `${value}n`;
    case "boolean":
      return `${value}`;
    case "undefined":
      return "undefined";
    case "symbol":
      return formatSymbol(value);
    default:
      return String(value);
  }
}

type AnyFunction = (...args: never[]) => unknown;

/* ── type checks that work across realms (no Node `util.types` in the browser) ── */

const toTag = (v: unknown) => Object.prototype.toString.call(v).slice(8, -1);

function isError(v: object): v is Error {
  return v instanceof Error || toTag(v) === "Error";
}
function isBoxed(v: object): boolean {
  const t = toTag(v);
  if (!["Number", "String", "Boolean", "Symbol", "BigInt"].includes(t)) return false;
  try {
    // A boxed primitive has the internal slot; plain objects with a spoofed tag throw here.
    ({ Number: Number.prototype.valueOf, String: String.prototype.valueOf, Boolean: Boolean.prototype.valueOf,
       Symbol: Symbol.prototype.valueOf, BigInt: BigInt.prototype.valueOf } as Record<string, (this: unknown) => unknown>)[t].call(v); // prettier-ignore
    return true;
  } catch {
    return false;
  }
}
const TYPED = new Set([
  "Int8Array", "Uint8Array", "Uint8ClampedArray", "Int16Array", "Uint16Array",
  "Int32Array", "Uint32Array", "Float32Array", "Float64Array", "BigInt64Array", "BigUint64Array", "Float16Array",
]); // prettier-ignore
function isTypedArray(v: object): v is ArrayLike<number> & object {
  return ArrayBuffer.isView(v) && !(v instanceof DataView);
}
function isAsyncFunction(fn: AnyFunction) {
  return toTag(fn) === "AsyncFunction" || toTag(fn) === "AsyncGeneratorFunction";
}
function isGeneratorFunction(fn: AnyFunction) {
  return toTag(fn) === "GeneratorFunction" || toTag(fn) === "AsyncGeneratorFunction";
}

/* ── constructor name / prefixes ─────────────────────────────────────────────── */

function getConstructorName(obj: object): string | null {
  let cur: object | null = obj;
  let firstProto: object | null | undefined;
  while (cur) {
    const desc = Object.getOwnPropertyDescriptor(cur, "constructor");
    if (desc && typeof desc.value === "function" && desc.value.name !== "") {
      let isInstance = false;
      try {
        isInstance = obj instanceof desc.value;
      } catch {
        /* non-callable instanceof target */
      }
      if (isInstance) return String(desc.value.name);
    }
    cur = Object.getPrototypeOf(cur);
    if (firstProto === undefined) firstProto = cur;
  }
  if (firstProto === null) return null;
  return toTag(obj) === "Object" ? "Object" : toTag(obj);
}

function getPrefix(constructor: string | null, tag: string, fallback: string, size = ""): string {
  if (constructor === null) {
    if (tag !== "" && fallback !== tag) return `[${fallback}${size}: null prototype] [${tag}] `;
    return `[${fallback}${size}: null prototype] `;
  }
  if (tag !== "" && constructor !== tag) return `${constructor}${size} [${tag}] `;
  return `${constructor}${size} `;
}

function getKeys(value: object): (string | symbol)[] {
  const keys: (string | symbol)[] = Object.keys(value);
  for (const sym of Object.getOwnPropertySymbols(value)) {
    if (Object.prototype.propertyIsEnumerable.call(value, sym)) keys.push(sym);
  }
  return keys;
}

function getFunctionBase(value: AnyFunction, constructor: string | null, tag: string): string {
  let stringified = "";
  try {
    stringified = Function.prototype.toString.call(value);
  } catch {
    /* revoked proxy etc. */
  }
  if (stringified.startsWith("class") && stringified.endsWith("}")) {
    const slice = stringified.slice(5, -1);
    const bracketIndex = slice.indexOf("{");
    if (bracketIndex !== -1 && (!slice.slice(0, bracketIndex).includes("(") || /^\s*\(/.test(slice) === false)) {
      const hasName = Object.prototype.hasOwnProperty.call(value, "name");
      const name = (hasName && value.name) || "(anonymous)";
      let base = `class ${name}`;
      if (constructor !== "Function" && constructor !== null) base += ` [${constructor}]`;
      if (tag !== "" && constructor !== tag) base += ` [${tag}]`;
      if (constructor !== null) {
        const superName = (Object.getPrototypeOf(value) as AnyFunction | null)?.name;
        if (superName) base += ` extends ${superName}`;
      } else base += " extends [null prototype]";
      return `[${base}]`;
    }
  }
  let type = "Function";
  if (isGeneratorFunction(value)) type = `Generator${type}`;
  if (isAsyncFunction(value)) type = `Async${type}`;
  let base = `[${type}`;
  if (constructor === null) base += " (null prototype)";
  base += value.name === "" ? " (anonymous)" : `: ${value.name}`;
  base += "]";
  if (constructor !== type && constructor !== null) base += ` ${constructor}`;
  if (tag !== "" && constructor !== tag) base += ` [${tag}]`;
  return base;
}

function formatError(err: Error, keys: (string | symbol)[], ctx: Ctx): string {
  let name = "Error";
  let message = "";
  try {
    name = err.name ? String(err.name) : "Error";
    message = err.message ? String(err.message) : "";
  } catch {
    /* hostile getters */
  }
  // Node hides name/message/stack keys that are already visible in the header.
  for (const k of ["name", "message", "stack"]) {
    const i = keys.indexOf(k);
    if (i !== -1) keys.splice(i, 1);
  }
  const header = message ? `${name}: ${message}` : name;
  const frames = ctx.errorFrames?.(err) ?? [];
  if (frames.length === 0) return `[${header}]`;
  const indentation = " ".repeat(ctx.indentationLvl);
  return [header, ...frames].join(`\n${indentation}`);
}

/* ── core ───────────────────────────────────────────────────────────────────── */

const INSPECT = Symbol.for("nodejs.util.inspect.custom");

function formatValue(ctx: Ctx, value: unknown, recurseTimes: number): string {
  const custom = typeof value === "object" && value !== null ? (value as Record<symbol, unknown>)[INSPECT] : null;
  if (typeof custom === "function") {
    const options = { depth: ctx.depth === null ? null : ctx.depth - recurseTimes };
    const result = custom.call(value, options.depth, options, inspect) as unknown;
    if (result !== value) return typeof result === "string" ? result : formatValue(ctx, result, recurseTimes);
  }
  if (typeof value !== "object" && typeof value !== "function") return formatPrimitive(value, ctx);
  if (value === null) return "null";
  if (ctx.seen.includes(value)) {
    let index = 1;
    if (ctx.circular === undefined) {
      ctx.circular = new Map([[value, index]]);
    } else {
      const existing = ctx.circular.get(value);
      if (existing === undefined) {
        index = ctx.circular.size + 1;
        ctx.circular.set(value, index);
      } else index = existing;
    }
    return `[Circular *${index}]`;
  }
  return formatRaw(ctx, value, recurseTimes);
}

type Formatter = (ctx: Ctx, value: never, recurseTimes: number) => string[];

function formatRaw(ctx: Ctx, value: object, recurseTimes: number): string {
  let keys: (string | symbol)[] = [];
  const constructor = getConstructorName(value);
  let tag: unknown;
  try {
    tag = (value as { [Symbol.toStringTag]?: unknown })[Symbol.toStringTag];
  } catch {
    tag = "";
  }
  if (
    typeof tag !== "string" ||
    (tag !== "" && Object.prototype.propertyIsEnumerable.call(value, Symbol.toStringTag))
  ) {
    tag = "";
  }
  const tagStr = tag as string;
  let base = "";
  let formatter: Formatter = () => [];
  let braces: [string, string];
  let noIterator = true;
  let extrasType = kObjectType;

  const hasIterator = typeof (value as { [Symbol.iterator]?: unknown })[Symbol.iterator] === "function";
  if (hasIterator || constructor === null) {
    noIterator = false;
    if (Array.isArray(value)) {
      const prefix =
        constructor !== "Array" || tagStr !== "" ? getPrefix(constructor, tagStr, "Array", `(${value.length})`) : "";
      keys = getKeys(value).filter((k) => typeof k === "symbol" || !isIndex(k, value.length));
      braces = [`${prefix}[`, "]"];
      if (value.length === 0 && keys.length === 0) return `${braces[0]}]`;
      extrasType = kArrayExtrasType;
      formatter = formatArray as Formatter;
    } else if (value instanceof Set || toTag(value) === "Set") {
      const size = (value as Set<unknown>).size;
      const prefix = getPrefix(constructor, tagStr, "Set", `(${size})`);
      keys = getKeys(value);
      formatter = formatSet as Formatter;
      if (size === 0 && keys.length === 0) return `${prefix}{}`;
      braces = [`${prefix}{`, "}"];
    } else if (value instanceof Map || toTag(value) === "Map") {
      const size = (value as Map<unknown, unknown>).size;
      const prefix = getPrefix(constructor, tagStr, "Map", `(${size})`);
      keys = getKeys(value);
      formatter = formatMap as Formatter;
      if (size === 0 && keys.length === 0) return `${prefix}{}`;
      braces = [`${prefix}{`, "}"];
    } else if ((value.constructor as { isShimBuffer?: boolean } | undefined)?.isShimBuffer) {
      // the simulated Node Buffer prints like the real one
      const data = value as unknown as Uint8Array;
      const hex = Array.from(data.subarray(0, 50), (b) => b.toString(16).padStart(2, "0")).join(" ");
      return `<Buffer ${hex}${data.length > 50 ? ` ... ${data.length - 50} more byte${data.length > 51 ? "s" : ""}` : ""}>`; // prettier-ignore
    } else if (isTypedArray(value)) {
      keys = getKeys(value).filter((k) => typeof k === "symbol" || !isIndex(k, value.length));
      const fallback = TYPED.has(toTag(value)) ? toTag(value) : "TypedArray";
      const size = value.length;
      const prefix = getPrefix(constructor, tagStr, fallback, `(${size})`);
      braces = [`${prefix}[`, "]"];
      if (value.length === 0 && keys.length === 0) return `${braces[0]}]`;
      formatter = formatTypedArray as Formatter;
      extrasType = kArrayExtrasType;
    } else {
      noIterator = true;
    }
  }
  if (noIterator) {
    keys = getKeys(value);
    braces = ["{", "}"];
    if (constructor === "Object") {
      if (toTag(value) === "Arguments") {
        braces[0] = "[Arguments] {";
      } else if (tagStr !== "") {
        braces[0] = `${getPrefix(constructor, tagStr, "Object")}{`;
      }
      if (keys.length === 0) return `${braces[0]}}`;
    } else if (typeof value === "function") {
      base = getFunctionBase(value as AnyFunction, constructor, tagStr);
      if (keys.length === 0) return base;
    } else if (value instanceof RegExp || toTag(value) === "RegExp") {
      base = RegExp.prototype.toString.call(value);
      const prefix = getPrefix(constructor, tagStr, "RegExp");
      if (prefix !== "RegExp ") base = `${prefix}${base}`;
      keys = keys.filter((k) => k !== "lastIndex");
      if (keys.length === 0) return base;
    } else if (value instanceof Date || toTag(value) === "Date") {
      const time = Date.prototype.getTime.call(value);
      base = Number.isNaN(time) ? Date.prototype.toString.call(value) : Date.prototype.toISOString.call(value);
      const prefix = getPrefix(constructor, tagStr, "Date");
      if (prefix !== "Date ") base = `${prefix}${base}`;
      if (keys.length === 0) return base;
    } else if (isError(value)) {
      base = formatError(value, keys, ctx);
      const cause = Object.getOwnPropertyDescriptor(value, "cause");
      if (cause && !cause.enumerable) keys.push("cause");
      const errors = Object.getOwnPropertyDescriptor(value, "errors");
      if (errors && !errors.enumerable && Array.isArray(errors.value)) keys.push("errors");
      if (keys.length === 0) return base;
    } else if (value instanceof Promise || toTag(value) === "Promise") {
      braces[0] = `${getPrefix(constructor, tagStr, "Promise")}{`;
      formatter = formatPromise as Formatter;
    } else if (toTag(value) === "WeakSet") {
      braces[0] = `${getPrefix(constructor, tagStr, "WeakSet")}{`;
      formatter = () => ["<items unknown>"];
    } else if (toTag(value) === "WeakMap") {
      braces[0] = `${getPrefix(constructor, tagStr, "WeakMap")}{`;
      formatter = () => ["<items unknown>"];
    } else if (toTag(value) === "WeakRef") {
      braces[0] = `${getPrefix(constructor, tagStr, "WeakRef")}{`;
      formatter = ((c: Ctx, v: WeakRef<object>, r: number) => [formatValue(c, v.deref(), r)]) as Formatter;
    } else if (value instanceof ArrayBuffer) {
      const bytes = [...new Uint8Array(value).slice(0, 50)].map((b) => b.toString(16).padStart(2, "0")).join(" ");
      const more =
        value.byteLength > 50 ? ` ... ${value.byteLength - 50} more byte${value.byteLength - 50 > 1 ? "s" : ""}` : "";
      const byteLength = value.byteLength;
      formatter = () => [`[Uint8Contents]: <${bytes}${more}>`, `[byteLength]: ${byteLength}`];
      braces[0] = `${getPrefix(constructor, tagStr, "ArrayBuffer")}{`;
    } else if (isBoxed(value)) {
      const t = toTag(value);
      const prim = (value as { valueOf(): unknown }).valueOf();
      let typeName = t;
      base = `[${typeName}`;
      if (typeName !== constructor) {
        if (constructor === null) base += " (null prototype)";
        else base += ` (${constructor})`;
      }
      base += `: ${formatPrimitive(prim, { ...ctx, compact: 3 })}]`;
      if (t === "String") keys = keys.filter((k) => typeof k === "symbol" || !isIndex(k, (prim as string).length));
      if (tagStr !== "" && tagStr !== constructor) base += ` [${tagStr}]`;
      typeName = "";
      if (keys.length === 0) return base;
    } else {
      braces[0] = `${getPrefix(constructor, tagStr, "Object")}{`;
      if (keys.length === 0) return `${braces[0]}}`;
    }
  }

  if (ctx.depth !== null && recurseTimes > ctx.depth) {
    let name = getPrefix(constructor, tagStr, "Object").slice(0, -1);
    if (constructor !== null) name = `[${name}]`;
    return name;
  }
  recurseTimes += 1;
  ctx.seen.push(value);
  ctx.currentDepth = recurseTimes;
  let output: string[];
  try {
    output = formatter(ctx, value as never, recurseTimes);
    for (const key of keys) output.push(formatProperty(ctx, value, recurseTimes, key, extrasType));
  } finally {
    ctx.seen.pop();
  }
  if (ctx.circular !== undefined) {
    const index = ctx.circular.get(value);
    if (index !== undefined) {
      const reference = `<ref *${index}>`;
      base = base === "" ? reference : `${reference} ${base}`;
    }
  }
  const res = reduceToSingleString(ctx, output, base, braces!, extrasType, recurseTimes, value);
  const budget = ctx.budget[ctx.indentationLvl] || 0;
  ctx.budget[ctx.indentationLvl] = budget + res.length;
  return res;
}

function isIndex(key: string | symbol, length: number): boolean {
  if (typeof key !== "string") return false;
  if (!/^(0|[1-9]\d*)$/.test(key)) return false;
  return Number(key) < Math.max(length, 2 ** 32 - 1);
}

function formatProperty(
  ctx: Ctx,
  value: object,
  recurseTimes: number,
  key: string | symbol | number,
  type: number,
): string {
  let name: string;
  let str: string;
  const desc = Object.getOwnPropertyDescriptor(value, key) ?? {
    value: (value as Record<string | symbol, unknown>)[key as string],
    enumerable: true,
  };
  if (desc.value !== undefined) {
    ctx.indentationLvl += 2;
    str = formatValue(ctx, desc.value, recurseTimes);
    ctx.indentationLvl -= 2;
  } else if (desc.get !== undefined) {
    str = desc.set !== undefined ? "[Getter/Setter]" : "[Getter]";
  } else if (desc.set !== undefined) {
    str = "[Setter]";
  } else {
    str = "undefined";
  }
  if (type === kArrayType) return str;
  if (typeof key === "symbol") {
    name = formatSymbol(key);
  } else if (key === "__proto__") {
    name = "['__proto__']";
  } else if (desc.enumerable === false) {
    name = `[${String(key)}]`;
  } else if (keyStrRegExp.test(String(key))) {
    name = String(key);
  } else {
    name = quoteString(String(key));
  }
  return `${name}: ${str}`;
}

function formatArray(ctx: Ctx, value: unknown[], recurseTimes: number): string[] {
  const valLen = value.length;
  const len = Math.min(Math.max(0, ctx.maxArrayLength), valLen);
  const remaining = valLen - len;
  const output: string[] = [];
  for (let i = 0; i < len; i++) {
    if (!Object.prototype.hasOwnProperty.call(value, i))
      return formatSpecialArray(ctx, value, recurseTimes, len, output, i);
    output.push(formatProperty(ctx, value, recurseTimes, i, kArrayType));
  }
  if (remaining > 0) output.push(`... ${remaining} more item${remaining > 1 ? "s" : ""}`);
  return output;
}

function formatSpecialArray(
  ctx: Ctx,
  value: unknown[],
  recurseTimes: number,
  maxLength: number,
  output: string[],
  i: number,
): string[] {
  const keys = Object.keys(value);
  let index = i;
  for (; i < keys.length && output.length < maxLength; i++) {
    const key = keys[i];
    const tmp = Number(key);
    if (!isIndex(key, value.length)) break;
    if (tmp !== index) {
      const emptyItems = tmp - index;
      output.push(`<${emptyItems} empty item${emptyItems > 1 ? "s" : ""}>`);
      index = tmp;
      if (output.length === maxLength) break;
    }
    output.push(formatProperty(ctx, value, recurseTimes, key, kArrayType));
    index++;
  }
  const remaining = value.length - index;
  if (output.length !== maxLength) {
    if (remaining > 0) output.push(`<${remaining} empty item${remaining > 1 ? "s" : ""}>`);
  } else if (remaining > 0) {
    output.push(`... ${remaining} more item${remaining > 1 ? "s" : ""}`);
  }
  return output;
}

function formatTypedArray(ctx: Ctx, value: ArrayLike<number | bigint>, recurseTimes: number): string[] {
  const length = value.length;
  const maxLength = Math.min(Math.max(0, ctx.maxArrayLength), length);
  const remaining = length - maxLength;
  const output: string[] = [];
  for (let i = 0; i < maxLength; i++) {
    const v = value[i];
    output.push(typeof v === "bigint" ? `${v}n` : formatNumber(v));
  }
  if (remaining > 0) output.push(`... ${remaining} more item${remaining > 1 ? "s" : ""}`);
  void recurseTimes;
  return output;
}

function formatSet(ctx: Ctx, value: Set<unknown>, recurseTimes: number): string[] {
  const length = value.size;
  const maxLength = Math.min(Math.max(0, ctx.maxArrayLength), length);
  const remaining = length - maxLength;
  const output: string[] = [];
  ctx.indentationLvl += 2;
  let i = 0;
  for (const v of value) {
    if (i >= maxLength) break;
    output.push(formatValue(ctx, v, recurseTimes));
    i++;
  }
  if (remaining > 0) output.push(`... ${remaining} more item${remaining > 1 ? "s" : ""}`);
  ctx.indentationLvl -= 2;
  return output;
}

function formatMap(ctx: Ctx, value: Map<unknown, unknown>, recurseTimes: number): string[] {
  const length = value.size;
  const maxLength = Math.min(Math.max(0, ctx.maxArrayLength), length);
  const remaining = length - maxLength;
  const output: string[] = [];
  ctx.indentationLvl += 2;
  let i = 0;
  for (const [k, v] of value) {
    if (i >= maxLength) break;
    output.push(`${formatValue(ctx, k, recurseTimes)} => ${formatValue(ctx, v, recurseTimes)}`);
    i++;
  }
  if (remaining > 0) output.push(`... ${remaining} more item${remaining > 1 ? "s" : ""}`);
  ctx.indentationLvl -= 2;
  return output;
}

function formatPromise(ctx: Ctx, value: Promise<unknown>, recurseTimes: number): string[] {
  const state = ctx.promiseState?.(value) ?? { state: "pending" };
  if (state.state === "pending") return ["<pending>"];
  ctx.indentationLvl += 2;
  const str = formatValue(ctx, state.state === "fulfilled" ? state.value : state.reason, recurseTimes);
  ctx.indentationLvl -= 2;
  return [state.state === "rejected" ? `<rejected> ${str}` : str];
}

function groupArrayElements(ctx: Ctx, output: string[], value: unknown[] | undefined): string[] {
  let totalLength = 0;
  let maxLength = 0;
  let i = 0;
  let outputLength = output.length;
  if (ctx.maxArrayLength < output.length) outputLength--; // ignore the "... more items" entry
  const separatorSpace = 2;
  const dataLen = new Array<number>(outputLength);
  for (; i < outputLength; i++) {
    const len = output[i].length; // Node uses getStringWidth; equal for the ASCII we print
    dataLen[i] = len;
    totalLength += len + separatorSpace;
    if (maxLength < len) maxLength = len;
  }
  const actualMax = maxLength + separatorSpace;
  if (actualMax * 3 + ctx.indentationLvl < ctx.breakLength && (totalLength / actualMax > 5 || maxLength <= 6)) {
    const approxCharHeights = 2.5;
    const averageBias = Math.sqrt(actualMax - totalLength / output.length);
    const biasedMax = Math.max(actualMax - 3 - averageBias, 1);
    const columns = Math.min(
      Math.round(Math.sqrt(approxCharHeights * biasedMax * outputLength) / biasedMax),
      Math.floor((ctx.breakLength - ctx.indentationLvl) / actualMax),
      ctx.compact * 4,
      15,
    );
    if (columns <= 1) return output;
    const tmp: string[] = [];
    const maxLineLength: number[] = [];
    for (let c = 0; c < columns; c++) {
      let lineLength = 0;
      for (let j = c; j < output.length; j += columns) if (dataLen[j] > lineLength) lineLength = dataLen[j];
      maxLineLength.push(lineLength + separatorSpace);
    }
    let padStart = true;
    if (value !== undefined) {
      for (let k = 0; k < output.length; k++) {
        if (typeof value[k] !== "number" && typeof value[k] !== "bigint") {
          padStart = false;
          break;
        }
      }
    }
    for (let k = 0; k < outputLength; k += columns) {
      const max = Math.min(k + columns, outputLength);
      let str = "";
      let j = k;
      for (; j < max - 1; j++) {
        const padding = maxLineLength[j - k];
        str += padStart ? `${output[j]}, `.padStart(padding, " ") : `${output[j]}, `.padEnd(padding, " ");
      }
      if (padStart) {
        const padding = maxLineLength[j - k] - separatorSpace;
        str += output[j].padStart(padding, " ");
      } else {
        str += output[j];
      }
      tmp.push(str);
    }
    if (ctx.maxArrayLength < output.length) tmp.push(output[outputLength]);
    output = tmp;
  }
  return output;
}

function isBelowBreakLength(ctx: Ctx, output: string[], start: number, base: string): boolean {
  let totalLength = output.length + start;
  if (totalLength + output.length > ctx.breakLength) return false;
  for (const entry of output) {
    totalLength += entry.length;
    if (totalLength > ctx.breakLength) return false;
  }
  return base === "" || !base.includes("\n");
}

function reduceToSingleString(
  ctx: Ctx,
  output: string[],
  base: string,
  braces: [string, string],
  extrasType: number,
  recurseTimes: number,
  value: unknown,
): string {
  const entries = output.length;
  if (extrasType === kArrayExtrasType && entries > 6) {
    output = groupArrayElements(ctx, output, Array.isArray(value) ? value : undefined);
  }
  if (ctx.currentDepth - recurseTimes < ctx.compact && entries === output.length) {
    const start = output.length + ctx.indentationLvl + braces[0].length + base.length + 10;
    if (isBelowBreakLength(ctx, output, start, base)) {
      const joined = output.join(", ");
      if (!joined.includes("\n")) {
        return `${base ? `${base} ` : ""}${braces[0]} ${joined} ${braces[1]}`;
      }
    }
  }
  const indentation = `\n${" ".repeat(ctx.indentationLvl)}`;
  return `${base ? `${base} ` : ""}${braces[0]}${indentation}  ${output.join(`,${indentation}  `)}${indentation}${braces[1]}`;
}

function makeCtx(opts: InspectOptions = {}): Ctx {
  return {
    depth: opts.depth === undefined ? 2 : opts.depth,
    breakLength: opts.breakLength ?? 80,
    compact: opts.compact ?? 3,
    maxArrayLength: opts.maxArrayLength ?? 100,
    maxStringLength: opts.maxStringLength ?? 10000,
    indentationLvl: 0,
    currentDepth: 0,
    seen: [],
    budget: {},
    promiseState: opts.promiseState,
    errorFrames: opts.errorFrames,
  };
}

/** `util.inspect(value)` */
export function inspect(value: unknown, opts?: InspectOptions): string {
  return formatValue(makeCtx(opts), value, 0);
}

function hasBuiltInToString(value: object): boolean {
  // Mirrors Node: objects whose toString is overridden by user code print via String().
  let proto: object | null = value;
  while (proto !== null) {
    const desc = Object.getOwnPropertyDescriptor(proto, "toString");
    if (desc) {
      return [Object.prototype.toString, Error.prototype.toString, Date.prototype.toString, Array.prototype.toString, RegExp.prototype.toString, Function.prototype.toString].includes(desc.value); // prettier-ignore
    }
    proto = Object.getPrototypeOf(proto);
  }
  return true;
}

function tryStringify(arg: unknown): string {
  try {
    return JSON.stringify(arg) as string;
  } catch (err) {
    if (err instanceof Error && /circular/i.test(err.message)) return "[Circular]";
    throw err;
  }
}

/** `util.format(...args)` — what `console.log` prints. */
export function formatLog(args: unknown[], opts?: InspectOptions): string {
  const first = args[0];
  let a = 0;
  let str = "";
  let join = "";
  if (typeof first === "string") {
    if (args.length === 1) return first;
    let tempStr = "";
    let lastPos = 0;
    for (let i = 0; i < first.length - 1; i++) {
      if (first.charCodeAt(i) === 37) {
        const nextChar = first.charCodeAt(++i);
        if (a + 1 !== args.length) {
          switch (nextChar) {
            case 115: {
              // %s
              const arg = args[++a];
              if (typeof arg === "number") tempStr = formatNumber(arg);
              else if (typeof arg === "bigint") tempStr = `${arg}n`;
              else if (typeof arg !== "object" || arg === null || !hasBuiltInToString(arg)) tempStr = String(arg);
              else tempStr = inspect(arg, { ...opts, depth: 0 });
              break;
            }
            case 106: // %j
              tempStr = tryStringify(args[++a]);
              break;
            case 100: {
              // %d
              const n = args[++a];
              if (typeof n === "bigint") tempStr = `${n}n`;
              else if (typeof n === "symbol") tempStr = "NaN";
              else tempStr = formatNumber(Number(n));
              break;
            }
            case 79: // %O
              tempStr = inspect(args[++a], opts);
              break;
            case 111: // %o
              tempStr = inspect(args[++a], { ...opts, depth: 4 });
              break;
            case 105: {
              // %i
              const n = args[++a];
              if (typeof n === "bigint") tempStr = `${n}n`;
              else if (typeof n === "symbol") tempStr = "NaN";
              else tempStr = formatNumber(parseInt(String(n)));
              break;
            }
            case 102: {
              // %f
              const n = args[++a];
              tempStr = typeof n === "symbol" ? "NaN" : formatNumber(parseFloat(String(n)));
              break;
            }
            case 99: // %c
              a += 1;
              tempStr = "";
              break;
            case 37: // %%
              str += first.slice(lastPos, i);
              lastPos = i + 1;
              continue;
            default:
              continue;
          }
          if (lastPos !== i - 1) str += first.slice(lastPos, i - 1);
          str += tempStr;
          lastPos = i + 1;
        } else if (nextChar === 37) {
          str += first.slice(lastPos, i);
          lastPos = i + 1;
        }
      }
    }
    if (lastPos !== 0) {
      a++;
      join = " ";
      if (lastPos < first.length) str += first.slice(lastPos);
    }
  }
  while (a < args.length) {
    const value = args[a];
    str += join;
    str += typeof value !== "string" ? inspect(value, opts) : value;
    join = " ";
    a++;
  }
  return str;
}
