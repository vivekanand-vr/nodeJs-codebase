/**
 * Question banks, split per topic so the app only loads what a session needs (dynamic import
 * → one chunk per topic). Add a topic: a `<id>.ts` file, an entry here and one in topics.ts.
 */
import type { GuessQuestion, TopicId } from "../../../src/lib/guess/types.ts";

export { TOPICS } from "./topics.ts";

export const loaders: Record<TopicId, () => Promise<GuessQuestion[]>> = {
  coercion: () => import("./coercion.ts").then((m) => m.default),
  equality: () => import("./equality.ts").then((m) => m.default),
  hoisting: () => import("./hoisting.ts").then((m) => m.default),
  scope: () => import("./scope.ts").then((m) => m.default),
  this: () => import("./this.ts").then((m) => m.default),
  prototypes: () => import("./prototypes.ts").then((m) => m.default),
  "event-loop": () => import("./event-loop.ts").then((m) => m.default),
  promises: () => import("./promises.ts").then((m) => m.default),
  generators: () => import("./generators.ts").then((m) => m.default),
  arrays: () => import("./arrays.ts").then((m) => m.default),
  objects: () => import("./objects.ts").then((m) => m.default),
  classes: () => import("./classes.ts").then((m) => m.default),
  "modern-js": () => import("./modern-js.ts").then((m) => m.default),
};
