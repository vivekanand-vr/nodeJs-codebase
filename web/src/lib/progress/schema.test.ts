import { describe, expect, it } from "vitest";
import { emptyProgress, normalize } from "./schema";

describe("normalize", () => {
  it("returns defaults for garbage", () => {
    for (const raw of [undefined, null, 42, "x", [], { profile: "no" }])
      expect(normalize(raw)).toEqual(emptyProgress());
  });

  it("keeps well-formed data unchanged", () => {
    const data = emptyProgress();
    data.profile.xp = 120;
    data.profile.streak = { current: 3, longest: 9, lastActiveDate: "2026-06-01", freezes: 1 };
    data.profile.activity = { "2026-06-01": 40 };
    data.profile.achievements = { "first-run": "2026-06-01T10:00:00.000Z" };
    data.profile.lastLesson = "m/a";
    data.lessons["m/a"] = {
      status: "completed",
      stars: 2,
      read: true,
      snippetsRun: ["1"],
      miniCheck: { "qz-foundations-001": true },
      challenges: { e: { passed: true, attempts: 1, usedHint: true, usedSolution: false, firstTry: false, difficulty: "easy", passedAt: "2026-06-01T10:00:00.000Z" } }, // prettier-ignore
      firstVisited: "2026-06-01T09:00:00.000Z",
      lastVisited: "2026-06-01T10:00:00.000Z",
      completedAt: "2026-06-01T10:00:00.000Z",
    };
    data.placements.js = { score: 9, total: 10, passed: true, takenAt: "2026-06-01T10:00:00.000Z" };
    expect(normalize(JSON.parse(JSON.stringify(data)))).toEqual(data);
  });

  it("repairs bad fields individually", () => {
    const out = normalize({
      profile: {
        xp: -5,
        streak: { current: 4, longest: 2, lastActiveDate: "yesterday", freezes: 9 },
        activity: { "2026-06-01": 10, nope: 5, "2026-06-02": -1 },
        settings: { dailyGoalXp: 5, reducedMotion: "yes" },
      },
      lessons: {
        ok: { status: "completed", stars: 7, snippetsRun: ["1", "1", 2], challenges: { c: { passed: false, firstTry: true }, bad: 1 } }, // prettier-ignore
        bad: "x",
      },
      placements: { js: { score: 12, total: 10, passed: false, takenAt: "t" }, ts: { score: 1 } },
    });
    expect(out.profile.xp).toBe(0);
    expect(out.profile.streak).toEqual({ current: 4, longest: 4, lastActiveDate: null, freezes: 2 });
    expect(out.profile.activity).toEqual({ "2026-06-01": 10 });
    expect(out.profile.settings).toEqual({ dailyGoalXp: 50, reducedMotion: false, sound: false });
    expect(Object.keys(out.lessons)).toEqual(["ok"]);
    expect(out.lessons.ok).toMatchObject({ status: "completed", stars: 3, snippetsRun: ["1"] });
    expect(out.lessons.ok.challenges).toEqual({ c: { passed: false, attempts: 0, usedHint: false, usedSolution: false, firstTry: false } }); // prettier-ignore
    expect(out.placements).toEqual({ js: { score: 10, total: 10, passed: true, takenAt: "t" } });
  });

  it("an in-progress lesson has no stars", () => {
    expect(normalize({ lessons: { a: { status: "weird", stars: 3 } } }).lessons.a).toMatchObject({ status: "in-progress", stars: 0 }); // prettier-ignore
  });
});
