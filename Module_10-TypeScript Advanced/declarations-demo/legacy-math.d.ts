// Type declarations for legacy-math.js
// A .d.ts file contains ONLY types — no implementation, no runtime output.

/** Restrict `value` to the inclusive range [min, max]. */
export declare function clamp(value: number, min: number, max: number): number;

/** Arithmetic mean, or `null` for an empty list. */
export declare function average(numbers: readonly number[]): number | null;

export declare class Vector {
  constructor(x: number, y: number);
  readonly x: number;
  readonly y: number;
  length(): number;
}

export declare const VERSION: string;
