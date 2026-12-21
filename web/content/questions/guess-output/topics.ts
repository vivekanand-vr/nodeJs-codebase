/** Topic metadata for the lobby. The bank file for a topic is `<id>.ts` next to this file. */
import type { TopicId } from "../../../src/lib/guess/types.ts";

export const TOPICS: { id: TopicId; label: string; blurb: string }[] = [
  { id: "coercion", label: "Type coercion", blurb: "What + , - and Number() really do" },
  { id: "equality", label: "Equality", blurb: "== vs === vs Object.is" },
  { id: "hoisting", label: "Hoisting & TDZ", blurb: "var, let, functions and the dead zone" },
  { id: "scope", label: "Scope & closures", blurb: "What a function remembers" },
  { id: "this", label: "this", blurb: "Who is `this` this time?" },
  { id: "prototypes", label: "Prototypes", blurb: "Chains, inheritance and lookups" },
  { id: "event-loop", label: "Event loop", blurb: "Sync, microtasks and timers" },
  { id: "promises", label: "Promises & async", blurb: "then, await and error flow" },
  { id: "generators", label: "Generators & iterators", blurb: "yield, next and iteration protocols" },
  { id: "arrays", label: "Arrays", blurb: "Methods, sort, holes and mutation" },
  { id: "objects", label: "Objects & copying", blurb: "References, spread and freezing" },
  { id: "classes", label: "Classes", blurb: "Fields, super and static" },
  { id: "modern-js", label: "Modern JS", blurb: "Destructuring, ?., ??, symbols and more" },
];
