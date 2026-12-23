"use client";

import { useRef, useState } from "react";
import { useDock } from "@/lib/editor/store";
import { useHydrated } from "@/lib/editor/use-hydrated";
import { ACHIEVEMENTS, stats } from "@/lib/progress/achievements";
import { applyBackup, backupFilename, createBackup, parseBackup, resetProgress } from "@/lib/progress/backup";
import { dateKey } from "@/lib/progress/dates";
import { streakView } from "@/lib/progress/engine";
import { levelProgress, rankFor } from "@/lib/progress/levels";
import { DAILY_GOALS } from "@/lib/progress/schema";
import { play } from "@/lib/sound/sound";
import { useProgress } from "@/lib/progress/store";
import { ProgressBar } from "./CourseProgress";
import { Heatmap } from "./Heatmap";
import { Download, Flame, Lock, Upload } from "lucide-react";
import { Icon } from "@/components/ui/Icon";
import { StarCount } from "@/components/ui/StarCount";

const card = "flex flex-col gap-4 rounded-2xl border border-border bg-surface p-5";
const btn =
  "inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-sm font-medium transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-text disabled:opacity-50";

export function ProfileView({ totalLessons }: { totalLessons: number }) {
  const hydrated = useHydrated();
  const data = useProgress((s) => s);
  if (!hydrated) return <p className="text-muted">Loading your progress…</p>;

  const { profile } = data;
  const lvl = levelProgress(profile.xp);
  const s = stats(data);
  const streak = streakView(profile.streak, dateKey(new Date()));
  const unlocked = ACHIEVEMENTS.filter((a) => profile.achievements[a.id]).length;

  const tiles: [string, React.ReactNode][] = [
    ["Lessons", `${s.lessonsCompleted}/${totalLessons}`],
    ["Stars", <StarCount key="stars" stars={s.stars} />],
    ["Challenges", s.challengesPassed],
    ["Snippets run", s.snippetsRun],
    [
      "Streak",
      <span key="streak" className="inline-flex items-center gap-1">
        <Flame aria-hidden="true" className="size-5 text-accent-text" />
        {streak.days}
      </span>,
    ],
    ["Longest streak", profile.streak.longest],
  ];

  return (
    <div className="flex flex-col gap-8">
      <header className="flex flex-wrap items-center gap-6">
        <span className="grid size-20 place-items-center rounded-2xl bg-accent font-mono text-3xl font-bold text-accent-contrast shadow-glow">
          {lvl.level}
        </span>
        <div className="flex min-w-60 flex-1 flex-col gap-2">
          <h1 className="text-3xl font-bold tracking-tight">
            <span className="highlight">{rankFor(lvl.level)}</span>
          </h1>
          <ProgressBar value={lvl.into} max={lvl.span} label={`Level ${lvl.level} progress`} />
          <p className="font-mono text-sm text-muted" data-testid="profile-xp">
            Level {lvl.level} · {profile.xp} XP · {lvl.toNext} XP to level {lvl.level + 1}
          </p>
        </div>
      </header>

      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {tiles.map(([label, value]) => (
          <div key={label} className="flex flex-col gap-1 rounded-xl border border-border bg-surface p-4">
            <dt className="text-xs text-muted">{label}</dt>
            <dd className="font-mono text-xl font-semibold">{value}</dd>
          </div>
        ))}
      </dl>

      <section aria-labelledby="activity-h" className={card}>
        <h2 id="activity-h" className="text-lg font-semibold">
          Activity
        </h2>
        <Heatmap activity={profile.activity} />
      </section>

      <section aria-labelledby="badges-h" className={card}>
        <h2 id="badges-h" className="text-lg font-semibold">
          Badges{" "}
          <span className="font-mono text-sm font-normal text-muted">
            {unlocked}/{ACHIEVEMENTS.length}
          </span>
        </h2>
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {ACHIEVEMENTS.map((a) => {
            const at = profile.achievements[a.id];
            return (
              <li
                key={a.id}
                className={`flex items-center gap-3 rounded-xl border p-3 ${at ? "border-accent/60 bg-accent/5" : "border-dashed border-border"}`}
              >
                <span
                  className={`grid size-10 shrink-0 place-items-center rounded-lg ${at ? "bg-accent/15 text-accent-text" : "bg-surface-2 text-muted"}`}
                >
                  {at ? <Icon name={a.icon} className="size-5" /> : <Lock aria-hidden="true" className="size-4" />}
                </span>
                <span className="flex min-w-0 flex-col">
                  <span className="text-sm font-semibold">
                    {a.title}
                    <span className="sr-only">{at ? " (unlocked)" : " (locked)"}</span>
                  </span>
                  <span className="text-xs text-muted">{a.description}</span>
                  {at && <span className="font-mono text-[11px] text-muted">{new Date(at).toLocaleDateString()}</span>}
                </span>
                {a.xp && <span className="ml-auto shrink-0 font-mono text-[11px] text-muted">+{a.xp} XP</span>}
              </li>
            );
          })}
        </ul>
      </section>

      <Settings />
      <DataControls />
    </div>
  );
}

function Settings() {
  const settings = useProgress((s) => s.profile.settings);
  const setSettings = useProgress((s) => s.setSettings);
  const fontSize = useDock((s) => s.fontSize);
  const setFontSize = useDock((s) => s.setFontSize);
  return (
    <section aria-labelledby="settings-h" className={card}>
      <h2 id="settings-h" className="text-lg font-semibold">
        Settings
      </h2>
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-sm font-medium">Daily XP goal</legend>
        <div className="flex flex-wrap gap-2">
          {DAILY_GOALS.map((g) => (
            <label
              key={g}
              className={`cursor-pointer rounded-lg border px-3 py-1.5 font-mono text-sm has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-accent-text ${
                settings.dailyGoalXp === g ? "border-accent bg-accent text-accent-contrast" : "border-border"
              }`}
            >
              <input
                type="radio"
                name="daily-goal"
                value={g}
                checked={settings.dailyGoalXp === g}
                onChange={() => setSettings({ dailyGoalXp: g })}
                className="sr-only"
              />
              {g} XP
            </label>
          ))}
        </div>
      </fieldset>
      <label className="flex items-center gap-3 text-sm">
        <input
          type="checkbox"
          checked={settings.reducedMotion}
          onChange={(e) => setSettings({ reducedMotion: e.target.checked })}
          className="size-4 accent-[var(--accent)]"
        />
        Reduce motion (no confetti or animations — your system setting is always respected)
      </label>
      <label className="flex items-center gap-3 text-sm">
        <input
          type="checkbox"
          checked={settings.sound}
          onChange={(e) => {
            setSettings({ sound: e.target.checked });
            if (e.target.checked) play("correct");
          }}
          className="size-4 accent-[var(--accent)]"
        />
        Sound effects for answers, badges and level-ups
      </label>
      <div className="flex items-center gap-3 text-sm">
        <span>Editor font size</span>
        <button
          type="button"
          className={`${btn} border border-border px-2.5 py-1`}
          onClick={() => setFontSize(fontSize - 1)}
        >
          A−<span className="sr-only">: smaller editor font</span>
        </button>{" "}
        {/* prettier-ignore */}
        <span className="w-10 text-center font-mono">{fontSize}px</span>
        <button
          type="button"
          className={`${btn} border border-border px-2.5 py-1`}
          onClick={() => setFontSize(fontSize + 1)}
        >
          A+<span className="sr-only">: larger editor font</span>
        </button>{" "}
        {/* prettier-ignore */}
      </div>
    </section>
  );
}

function DataControls() {
  const fileRef = useRef<HTMLInputElement>(null);
  const [message, setMessage] = useState<{ tone: "ok" | "error"; text: string } | null>(null);
  const [pending, setPending] = useState<{ entries: Record<string, string>; summary: string } | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  const exportFile = () => {
    const blob = new Blob([JSON.stringify(createBackup(localStorage), null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = Object.assign(document.createElement("a"), { href: url, download: backupFilename() });
    a.click();
    URL.revokeObjectURL(url);
    setMessage({ tone: "ok", text: "Backup downloaded." });
  };

  const pickFile = async (file: File | undefined) => {
    if (!file) return;
    const result = parseBackup(await file.text());
    if (fileRef.current) fileRef.current.value = "";
    if (!result.ok) {
      setPending(null);
      setMessage({ tone: "error", text: result.error });
      return;
    }
    setMessage(null);
    setPending({ entries: result.entries, summary: result.summary });
  };

  return (
    <section aria-labelledby="data-h" className={card}>
      <div className="flex flex-col gap-1">
        <h2 id="data-h" className="text-lg font-semibold">
          Your data
        </h2>
        <p className="text-sm text-muted">
          Progress lives only in this browser. Export a backup to move it to another browser or keep it safe.
        </p>
      </div>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={exportFile}
          className={`${btn} bg-accent text-accent-contrast hover:brightness-105`}
        >
          <Download aria-hidden="true" className="size-4" /> Export progress
        </button>
        <label
          className={`${btn} cursor-pointer border border-border hover:border-accent has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-accent-text`}
        >
          <Upload aria-hidden="true" className="size-4" /> Import backup…
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            className="sr-only"
            data-testid="import-file"
            onChange={(e) => void pickFile(e.target.files?.[0])}
          />
        </label>
        {confirmReset ? (
          <span className="flex flex-wrap items-center gap-2 text-sm">
            Delete all XP, lessons, badges and drafts?
            <button
              type="button"
              onClick={() => {
                resetProgress(localStorage);
                location.reload();
              }}
              className={`${btn} bg-danger text-white hover:brightness-110`}
            >
              Yes, reset everything
            </button>
            <button type="button" onClick={() => setConfirmReset(false)} className={`${btn} text-muted`}>
              Cancel
            </button>
          </span>
        ) : (
          <button
            type="button"
            onClick={() => setConfirmReset(true)}
            className={`${btn} border border-danger/50 text-danger hover:bg-danger/10`}
          >
            Reset progress…
          </button>
        )}
      </div>
      {pending && (
        <div
          role="alertdialog"
          aria-labelledby="import-h"
          className="flex flex-col gap-2 rounded-xl border border-accent p-4"
        >
          <p id="import-h" className="text-sm">
            Replace your current progress with this backup (<span className="font-mono">{pending.summary}</span>)?
          </p>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => {
                applyBackup(pending.entries, localStorage);
                location.reload();
              }}
              className={`${btn} bg-accent text-accent-contrast`}
            >
              Import and replace
            </button>
            <button type="button" onClick={() => setPending(null)} className={`${btn} text-muted`}>
              Cancel
            </button>
          </div>
        </div>
      )}
      {message && (
        <p role="status" className={`text-sm ${message.tone === "error" ? "text-danger" : "text-success"}`}>
          {message.text}
        </p>
      )}
    </section>
  );
}
