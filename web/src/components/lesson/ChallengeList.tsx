"use client";

import type { Challenge, Difficulty } from "@/lib/content/challenge-types";
import { useDock, useDrafts } from "@/lib/editor/store";
import { useHydrated } from "@/lib/editor/use-hydrated";
import { useProgress } from "@/lib/progress/store";
import { renderInline } from "./inline";
import { Check } from "lucide-react";
import { ArrowRight } from "lucide-react";

const DIFFICULTY: Record<Difficulty, { label: string; className: string }> = {
  easy: { label: "Easy", className: "border-success/50 text-success" },
  medium: { label: "Medium", className: "border-info/50 text-info" },
  hard: { label: "Hard", className: "border-danger/50 text-danger" },
  boss: { label: "Boss", className: "border-accent bg-accent/15 text-accent-text" },
};

export const challengeDocId = (lessonKey: string, id: string) => `challenge:${lessonKey}/${id}`;

export function ChallengeList({
  lessonKey,
  lessonTitle,
  challenges,
}: {
  lessonKey: string;
  lessonTitle: string;
  challenges: Challenge[];
}) {
  const openDoc = useDock((s) => s.openDoc);
  const drafts = useDrafts((s) => s.drafts);
  const hydrated = useHydrated();
  const progress = useProgress((s) => s.lessons[lessonKey]?.challenges);
  return (
    <ol className="grid gap-4 md:grid-cols-2">
      {challenges.map((c, i) => {
        const id = challengeDocId(lessonKey, c.id);
        const d = DIFFICULTY[c.difficulty];
        const p = hydrated ? progress?.[c.id] : undefined;
        return (
          <li key={c.id} className="flex flex-col gap-3 rounded-xl border border-border bg-surface p-5">
            <div className="flex items-center gap-2">
              <span className="font-mono text-sm text-accent-text">{String(i + 1).padStart(2, "0")}</span>
              <span className={`rounded-full border px-2 py-0.5 font-mono text-[11px] ${d.className}`}>{d.label}</span>
              <span className="rounded-full border border-border px-2 py-0.5 font-mono text-[11px] text-muted">
                {c.language === "ts" ? "TS" : "JS"}
              </span>
              {p?.passed ? (
                <span className="ml-auto inline-flex items-center gap-1 rounded-full bg-success/15 px-2 py-0.5 font-mono text-[11px] text-success">
                  <Check aria-hidden="true" className="size-3" /> Passed{p.usedSolution ? " · solution" : ""}
                </span>
              ) : (
                <span className="ml-auto font-mono text-xs text-muted">
                  {p?.attempts ? `${p.attempts} ${p.attempts === 1 ? "try" : "tries"} · ` : ""}+{c.xp} XP
                </span>
              )}
            </div>
            <h3 className="font-semibold">{c.title}</h3>
            <p className="text-sm leading-6 text-muted">{renderInline(c.prompt.split(/\n{2,}/)[0])}</p>
            <button
              type="button"
              onClick={() =>
                openDoc({
                  id,
                  title: c.title,
                  context: lessonTitle,
                  language: c.language,
                  initialCode: c.starterCode,
                  challenge: c,
                  lessonKey,
                })
              }
              className="mt-auto self-start rounded-md bg-accent px-3 py-1.5 text-sm font-medium text-accent-contrast hover:brightness-95 focus-visible:outline-2 focus-visible:outline-accent-text"
            >
              {hydrated && drafts[id] ? "Continue" : "Solve"} in editor
              <ArrowRight aria-hidden="true" className="ml-1 inline size-3.5 align-[-2px]" />
            </button>
          </li>
        );
      })}
    </ol>
  );
}
