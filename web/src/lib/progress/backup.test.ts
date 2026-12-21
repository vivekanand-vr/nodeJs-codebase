import { beforeEach, describe, expect, it } from "vitest";
import { THEME_STORAGE_KEY } from "@/lib/site";
import { applyBackup, checksum, createBackup, parseBackup, resetProgress } from "./backup";
import { emptyProgress } from "./schema";
import { KEYS, safeSetItem } from "./storage";

class MemoryStorage implements Storage {
  map = new Map<string, string>();
  quota = Infinity;
  get length() {
    return this.map.size;
  }
  key = (i: number) => [...this.map.keys()][i] ?? null;
  getItem = (k: string) => this.map.get(k) ?? null;
  setItem = (k: string, v: string) => {
    const size = [...this.map].reduce((n, [key, val]) => n + (key === k ? 0 : val.length), 0) + v.length;
    if (size > this.quota) throw new DOMException("full", "QuotaExceededError");
    this.map.set(k, v);
  };
  removeItem = (k: string) => void this.map.delete(k);
  clear = () => this.map.clear();
}

let store: MemoryStorage;
beforeEach(() => {
  store = new MemoryStorage();
  const p = emptyProgress();
  p.profile.xp = 250;
  store.setItem(KEYS.profile, JSON.stringify({ state: p.profile, version: 1 }));
  store.setItem(KEYS.progress, JSON.stringify({ state: { lessons: { "m/a": { status: "completed", stars: 1, read: true, snippetsRun: [], challenges: {}, firstVisited: "2026-06-01T00:00:00.000Z", lastVisited: "2026-06-01T00:00:00.000Z", completedAt: "2026-06-01T00:00:00.000Z" } }, placements: {} }, version: 1 })); // prettier-ignore
  store.setItem(KEYS.drafts, JSON.stringify({ state: { drafts: { a: "x" } }, version: 0 }));
  store.setItem(KEYS.questions, JSON.stringify({ state: { stats: { "go-this-001": { seen: 2, correct: 1, wrong: 1, box: 2, nextDue: 5 } } }, version: 1 })); // prettier-ignore
  store.setItem(KEYS.history, JSON.stringify({ state: { sessions: [{ at: "2026-06-01T00:00:00.000Z", mode: "blitz", scope: "all", score: 400, correct: 4, total: 6, bestCombo: 3, xp: 40, missed: ["go-this-001"] }] }, version: 1 })); // prettier-ignore
  store.setItem(THEME_STORAGE_KEY, "dark");
  store.setItem("other-app", "keep out");
});

describe("backup", () => {
  it("round-trips through a file", () => {
    const backup = createBackup(store, new Date("2026-06-02T00:00:00Z"));
    expect(Object.keys(backup.data)).not.toContain("other-app");
    const parsed = parseBackup(JSON.stringify(backup, null, 2));
    expect(parsed).toMatchObject({ ok: true, summary: "250 XP · 1 lessons completed" });
    const target = new MemoryStorage();
    target.setItem(KEYS.drafts, JSON.stringify({ state: { drafts: { stale: "y" } }, version: 0 }));
    if (parsed.ok) applyBackup(parsed.entries, target);
    expect(JSON.parse(target.getItem(KEYS.profile)!).state.xp).toBe(250);
    expect(JSON.parse(target.getItem(KEYS.drafts)!).state.drafts).toEqual({ a: "x" });
    expect(target.getItem(THEME_STORAGE_KEY)).toBe("dark");
  });

  it("carries question stats and history, repairing damaged ones", () => {
    const parsed = parseBackup(JSON.stringify(createBackup(store)));
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(JSON.parse(parsed.entries[KEYS.questions]).state.stats["go-this-001"].box).toBe(2);
    expect(JSON.parse(parsed.entries[KEYS.history]).state.sessions[0]).toMatchObject({ mode: "blitz", score: 400 });

    const data = { [KEYS.questions]: { state: { stats: { "go-this-001": { box: 99, seen: "x" }, bad: 1 } } }, [KEYS.history]: { state: { sessions: "nope" } } }; // prettier-ignore
    const damaged = parseBackup(JSON.stringify({ format: "jslearn-backup", version: 1, exportedAt: "", data, checksum: checksum(JSON.stringify(data)) })); // prettier-ignore
    expect(damaged.ok).toBe(true);
    if (damaged.ok) {
      expect(JSON.parse(damaged.entries[KEYS.questions]).state.stats).toEqual({ "go-this-001": { seen: 0, correct: 0, wrong: 0, box: 5, nextDue: 0 } }); // prettier-ignore
      expect(JSON.parse(damaged.entries[KEYS.history]).state.sessions).toEqual([]);
    }
  });

  it("rejects bad files with a reason", () => {
    const good = createBackup(store);
    const cases: [string, RegExp][] = [
      ["{", /valid JSON/],
      [JSON.stringify({ hello: 1 }), /isn't a progress backup/],
      [JSON.stringify({ ...good, version: 99 }), /newer version/],
      [JSON.stringify({ ...good, data: { ...good.data, x: 1 } }), /checksum/],
    ];
    for (const [text, error] of cases) {
      const out = parseBackup(text);
      expect(out.ok).toBe(false);
      if (!out.ok) expect(out.error).toMatch(error);
    }
  });

  it("normalizes hand-made but checksummed data", () => {
    const data = { [KEYS.profile]: { state: { xp: "lots" }, version: 1 } };
    const out = parseBackup(JSON.stringify({ format: "jslearn-backup", version: 1, exportedAt: "", data, checksum: checksum(JSON.stringify(data)) })); // prettier-ignore
    expect(out.ok).toBe(true);
    if (out.ok) expect(JSON.parse(out.entries[KEYS.profile]).state.xp).toBe(0);
  });

  it("reset keeps preferences", () => {
    resetProgress(store);
    expect(store.getItem(KEYS.profile)).toBeNull();
    expect(store.getItem(KEYS.drafts)).toBeNull();
    expect(store.getItem(KEYS.questions)).toBeNull();
    expect(store.getItem(KEYS.history)).toBeNull();
    expect(store.getItem(THEME_STORAGE_KEY)).toBe("dark");
  });
});

describe("safeSetItem", () => {
  it("trims old drafts when storage is full, then saves", () => {
    const drafts = Object.fromEntries(Array.from({ length: 10 }, (_, i) => [`d${i}`, "x".repeat(100)]));
    store.setItem(KEYS.drafts, JSON.stringify({ state: { drafts }, version: 0 }));
    store.quota = [...store.map.values()].reduce((n, v) => n + v.length, 0) + 50;
    expect(safeSetItem(KEYS.profile, store.getItem(KEYS.profile)! + "x".repeat(200), store)).toBe(true);
    const kept = Object.keys(JSON.parse(store.getItem(KEYS.drafts)!).state.drafts);
    expect(kept).toEqual(["d5", "d6", "d7", "d8", "d9"]);
  });

  it("gives up quietly when nothing can be freed", () => {
    store.quota = 0;
    expect(safeSetItem(KEYS.drafts, "x", store)).toBe(false);
  });
});
