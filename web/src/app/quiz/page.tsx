import type { Metadata } from "next";
import { Suspense } from "react";
import { QuizLobby } from "@/components/quiz/QuizLobby";
import { getCourse } from "@/lib/content/course";

export const metadata: Metadata = { title: "Quiz", description: "Quizzes by track, topic or everything at once." };

export default function QuizPage() {
  const tracks = getCourse().tracks.map((t) => ({
    id: t.id,
    title: t.title,
    modules: t.modules.map((m) => ({ id: m.id, title: m.title })),
  }));
  return (
    <Suspense fallback={<p className="text-muted">Loading…</p>}>
      <QuizLobby tracks={tracks} />
    </Suspense>
  );
}
