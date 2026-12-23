/**
 * Coding challenges per lesson, keyed by lesson key (`<moduleId>/<slug>`).
 * Each lesson's file exports `challenges`; content/challenges.test.ts proves every solution
 * passes and every starter fails.
 */
import type { Challenge } from "../../src/lib/content/challenge-types.ts";
import { challenges as arrayFunctionExpressions } from "./array-mastery/array-function-expressions.ts";
import { challenges as eventLoopDeepDive } from "./async-await-event-loop/event-loop-deep-dive.ts";
import { challenges as destructuring } from "./data-structures-1/destructuring-spread-rest.ts";
import { challenges as debounceAndThrottle } from "./functional-and-patterns/debounce-and-throttle.ts";
import { challenges as functions } from "./functions-1/functions.ts";
import { challenges as closures } from "./functions-2/closures.ts";
import { challenges as es6Classes } from "./objects-and-prototypes/es6-classes.ts";
import { challenges as promiseCombinators } from "./promises/promise-combinators.ts";
import { challenges as callApplyBind } from "./this-and-context/call-apply-bind.ts";
import { challenges as generics } from "./ts-advanced-types/generics-deep-dive.ts";
import { bossByModule } from "./boss.ts";
import { advancedJs } from "./wave1/advanced-js.ts";
import { foundations } from "./wave1/foundations.ts";
import { polyfills } from "./wave1/polyfills.ts";
import { underTheHood } from "./wave1/under-the-hood.ts";
import { advancedTypes } from "./wave2/advanced-types.ts";
import { inPractice } from "./wave2/in-practice.ts";
import { typeArena } from "./wave2/type-arena.ts";

export const challengesByLesson: Record<string, Challenge[]> = {
  ...foundations,
  ...underTheHood,
  ...advancedJs,
  ...advancedTypes,
  ...inPractice,
  ...typeArena,
  "from-scratch/polyfills-from-scratch": polyfills,
  "functions-1/functions": functions,
  "data-structures-1/destructuring-spread-rest": destructuring,
  "this-and-context/call-apply-bind": callApplyBind,
  "objects-and-prototypes/es6-classes": es6Classes,
  "functions-2/closures": closures,
  "array-mastery/array-function-expressions": arrayFunctionExpressions,
  "promises/promise-combinators": promiseCombinators,
  "async-await-event-loop/event-loop-deep-dive": eventLoopDeepDive,
  "functional-and-patterns/debounce-and-throttle": debounceAndThrottle,
  "ts-advanced-types/generics-deep-dive": generics,
};

export const challengesFor = (lessonKey: string): Challenge[] => challengesByLesson[lessonKey] ?? [];

export { bossByModule };
/** Boss progress is stored like a lesson's, under this key (no lesson has the slug "boss"). */
export const bossKey = (moduleId: string) => `${moduleId}/boss`;
