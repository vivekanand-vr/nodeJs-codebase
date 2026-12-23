import { ArrowRight, Target, Timer } from "lucide-react";
import Link from "next/link";
import { Dashboard } from "@/components/progress/Dashboard";
import { getCourse, lessonHref } from "@/lib/content/course";
import { site } from "@/lib/site";

export default function Home() {
  const { totals, tracks } = getCourse();
  const lessonIndex = tracks.flatMap((t) =>
    t.modules.flatMap((m) =>
      m.lessons.map((l) => ({ key: l.key, title: l.title, href: lessonHref(l), module: `${m.number} ${m.title}` })),
    ),
  );
  const trackIndex = tracks.map((t) => ({
    id: t.id,
    number: t.number,
    title: t.title,
    lessonKeys: t.modules.flatMap((m) => m.lessons.map((l) => l.key)),
  }));
  return (
    <div className="flex flex-col gap-12">
      <section className="flex flex-col gap-5 pt-6">
        <p className="font-mono text-sm uppercase tracking-[0.2em] text-accent-text">
          &gt; console.log(&quot;ready&quot;)
        </p>
        <h1 className="max-w-3xl text-4xl font-bold tracking-tight sm:text-5xl">
          <span className="highlight">{site.name}</span>
        </h1>
        <p className="max-w-2xl text-lg text-muted">{site.tagline}</p>
        <p className="font-mono text-sm text-muted">
          {totals.tracks} tracks · {totals.modules} modules · {totals.lessons} lessons · {totals.outputComments}{" "}
          &quot;guess the output&quot; moments
        </p>
        <div className="flex flex-wrap gap-3">
          <Link
            href="/learn/"
            className="inline-flex h-11 items-center rounded-lg bg-accent px-5 font-semibold text-accent-contrast shadow-glow transition hover:brightness-105 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-text"
          >
            Start learning <ArrowRight aria-hidden="true" className="ml-2 size-4" />
          </Link>
          <Link
            href="/guess/"
            className="inline-flex h-11 items-center gap-2 rounded-lg border border-border bg-surface px-5 font-medium transition hover:border-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-text"
          >
            <Timer aria-hidden="true" className="size-4 text-accent-text" /> Guess the Output
          </Link>
          <Link
            href="/quiz/"
            className="inline-flex h-11 items-center gap-2 rounded-lg border border-border bg-surface px-5 font-medium transition hover:border-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-text"
          >
            <Target aria-hidden="true" className="size-4 text-accent-text" /> Take a quiz
          </Link>
        </div>
      </section>

      <Dashboard lessons={lessonIndex} tracks={trackIndex} />
    </div>
  );
}
