import type { Metadata } from "next";
import { Suspense } from "react";
import { GuessPlay } from "@/components/guess/GuessPlay";

export const metadata: Metadata = { title: "Guess the Output — round" };

export default function PlayPage() {
  // the round's settings come from the query string, which only exists in the browser
  return (
    <Suspense fallback={<p className="text-muted">Loading round…</p>}>
      <GuessPlay />
    </Suspense>
  );
}
