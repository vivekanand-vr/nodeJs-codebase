"use client";
/** Spaced repetition of missed Guess and Quiz questions, plus unsolved challenges (§9.7). */
import Link from "next/link";
import { useRouter } from "next/navigation";
import { newSeed } from "@/lib/guess/config";
import { BOX_DAYS } from "@/lib/guess/srs";
import { useQuestionStats } from "@/lib/guess/store";
import { useHydrated } from "@/lib/editor/use-hydrated";
import { useProgress } from "@/lib/progress/store";
import { retryHref } from "@/lib/quiz/config";
import { REVIEW_SIZE, reviewDeck } from "@/lib/quiz/review";

const btn =
  "inline-flex h-11 items-center rounded-lg px-5 font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-text disabled:opacity-50";

export function ReviewDeck({ lessonTitles }: { lessonTitles: Record<string, string> }) {
  const router = useRouter();
  const hydrated = useHydrated();
  const stats = useQuestionStats((s) => s.stats);
  const lessons = useProgress((s) => s.lessons);
  if (!hydrated) return <p className="text-muted">Loading your deck…</p>;

  const deck = reviewDeck(stats);
  const failed = Object.entries(lessons).filter(
    ([key, l]) => lessonTitles[key] && Object.values(l.challenges).some((c) => !c.passed && c.attempts > 0),
  );
  const start = (ids: string[]) => router.push(retryHref(ids.slice(0, REVIEW_SIZE), newSeed()));

  return (
    <div className="flex flex-col gap-8">
      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {deck.boxes.map((n, i) => (
          <div key={i} className="rounded-xl border border-border bg-surface p-4">
            <dt className="text-xs text-muted">
              Box {i + 1} · {BOX_DAYS[i] ? `every ${BOX_DAYS[i]} ${BOX_DAYS[i] === 1 ? "day" : "days"}` : "right away"}
            </dt>
            <dd className="font-mono text-2xl font-semibold">{n}</dd>
          </div>
        ))}
      </dl>

      {deck.all.length ? (
        <div className="flex flex-col gap-3">
          <p data-testid="due-count">
            {deck.due.length
              ? `${deck.due.length} due today (${deck.all.length} in the deck).`
              : `Nothing is due today. ${deck.all.length} waiting in the deck.`}
          </p>
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              disabled={!deck.due.length}
              onClick={() => start(deck.due)}
              className={`${btn} bg-accent text-accent-contrast shadow-glow hover:brightness-105`}
            >
              Review {Math.min(deck.due.length, REVIEW_SIZE)} due
            </button>
            <button type="button" onClick={() => start(deck.all)} className={`${btn} border border-border bg-surface`}>
              Practise ahead
            </button>
          </div>
        </div>
      ) : (
        <p className="text-muted">
          Your deck is empty. Questions you miss in a{" "}
          <Link href="/quiz/" className="text-accent-text underline">
            quiz
          </Link>{" "}
          or in{" "}
          <Link href="/guess/" className="text-accent-text underline">
            Guess the Output
          </Link>{" "}
          come back here.
        </p>
      )}

      {failed.length > 0 && (
        <section aria-labelledby="failed-h" className="flex flex-col gap-3">
          <h2 id="failed-h" className="text-lg font-semibold">
            Challenges to retry
          </h2>
          <ul className="flex flex-col gap-2">
            {failed.map(([key]) => (
              <li key={key}>
                <Link href={`/learn/${key}/#challenges`} className="text-accent-text underline">
                  {lessonTitles[key]}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
