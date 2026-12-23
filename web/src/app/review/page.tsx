import type { Metadata } from "next";
import { ReviewDeck } from "@/components/quiz/ReviewDeck";
import { allLessons } from "@/lib/content/course";

export const metadata: Metadata = { title: "Review", description: "Spaced repetition of the questions you missed." };

export default function ReviewPage() {
  const titles = Object.fromEntries(allLessons().map((l) => [l.key, l.title]));
  return (
    <div className="flex flex-col gap-8">
      <header className="flex flex-col gap-3">
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
          <span className="highlight">Review</span>
        </h1>
        <p className="max-w-2xl text-muted">
          Each correct answer moves a question to the next box and shows it less often. A wrong one sends it back to box
          1. After box 4 it leaves the deck.
        </p>
      </header>
      <ReviewDeck lessonTitles={titles} />
    </div>
  );
}
