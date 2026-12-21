import { describe, expect, it } from "vitest";
import { configToQuery, parseConfig } from "./config";

const parse = (q: string) => parseConfig(new URLSearchParams(q), "fallback");

describe("round config in the URL", () => {
  it("falls back to safe defaults for missing or hostile values", () => {
    expect(parse("")).toEqual({ mode: "classic", topics: [], difficulty: "mixed", length: 10, seed: "fallback" });
    expect(parse("mode=hack&diff=9&n=999&seed=a b&topics=nope,,x")).toEqual({
      mode: "classic", topics: [], difficulty: "mixed", length: 10, seed: "fallback" }); // prettier-ignore
  });

  it("round-trips a full config", () => {
    const c = { mode: "survival" as const, topics: ["this" as const, "arrays" as const], difficulty: 3 as const, length: 30, seed: "ab-12", ids: ["go-this-001"] }; // prettier-ignore
    expect(parse(configToQuery(c))).toEqual(c);
  });

  it("keeps only known topics (once) and well-formed ids", () => {
    const c = parse("topics=this,this,arrays,bogus&ids=go-this-001,../x,go-event-loop-016");
    expect(c.topics).toEqual(["this", "arrays"]);
    expect(c.ids).toEqual(["go-this-001", "go-event-loop-016"]);
  });
});
