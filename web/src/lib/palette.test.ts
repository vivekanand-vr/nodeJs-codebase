import { describe, expect, it } from "vitest";
import { search } from "./palette";

const items = [
  { title: "Quiz", context: "Go to" },
  { title: "Closures", context: "Functions" },
  { title: "Stale Closures", context: "JS for React" },
  { title: "Event Loop", context: "Async" },
];
const titles = (q: string) => search(items, q).map((i) => i.title);

describe("palette search", () => {
  it("lists the first items for an empty query", () => expect(titles("")).toHaveLength(4));
  it("puts titles that start with the query first", () => expect(titles("clos")).toEqual(["Closures", "Stale Closures"])); // prettier-ignore
  it("matches every word, in title or context", () => {
    expect(titles("react clos")).toEqual(["Stale Closures"]);
    expect(titles("closures async")).toEqual([]);
  });
});
