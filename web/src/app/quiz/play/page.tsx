import type { Metadata } from "next";
import { Suspense } from "react";
import { QuizPlay } from "@/components/quiz/QuizPlay";

export const metadata: Metadata = { title: "Quiz — round" };

export default function QuizPlayPage() {
  // the round's settings come from the query string, which only exists in the browser
  return (
    <Suspense fallback={<p className="text-muted">Loading quiz…</p>}>
      <QuizPlay />
    </Suspense>
  );
}
