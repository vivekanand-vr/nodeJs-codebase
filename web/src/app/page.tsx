import Link from "next/link";
import { Dashboard } from "@/components/progress/Dashboard";
import { getCourse, lessonHref } from "@/lib/content/course";
import { site } from "@/lib/site";

const MODES = [
  {
    title: "Learn",
    icon: "📚",
    text: "Theory, highlighted code and key takeaways — from first variable to senior frontend & Node backend.",
    phase: "Live",
    href: "/learn/",
  },
  {
    title: "Guess the Output",
    icon: "⏱️",
    text: "Timed rounds on coercion, the event loop, closures, this-binding and more.",
    phase: "Live",
    href: "/guess/",
  },
  {
    title: "Quiz",
    icon: "🎯",
    text: "Pick a module, get random scored questions against the clock.",
    phase: "Phase 5",
    href: null,
  },
  {
    title: "Playground",
    icon: "🧪",
    text: "Run JS & TS in a sandboxed editor, right in the browser.",
    phase: "Soon",
    href: null,
  },
] as const;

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
            Start learning →
          </Link>
          <span className="inline-flex h-11 items-center rounded-lg border border-border bg-surface px-5 text-muted">
            Take the placement quiz
          </span>
        </div>
      </section>

      <Dashboard lessons={lessonIndex} tracks={trackIndex} />

      <section aria-labelledby="modes-heading" className="flex flex-col gap-4">
        <h2 id="modes-heading" className="text-sm font-semibold uppercase tracking-wider text-muted">
          Game modes
        </h2>
        <ul className="grid gap-4 sm:grid-cols-2">
          {MODES.map((m) => {
            const body = (
              <>
                <div className="flex items-center justify-between">
                  <h3 className="text-lg font-semibold">
                    <span aria-hidden="true" className="mr-2">
                      {m.icon}
                    </span>
                    {m.title}
                  </h3>
                  <span
                    className={`rounded-full px-2.5 py-0.5 font-mono text-xs ${m.href ? "bg-accent text-accent-contrast" : "bg-surface-2 text-muted"}`}
                  >
                    {m.phase}
                  </span>
                </div>
                <p className="text-sm text-muted">{m.text}</p>
              </>
            );
            const cls = "flex h-full flex-col gap-2 rounded-xl border border-border bg-surface p-5 transition";
            return (
              <li key={m.title}>
                {m.href ? (
                  <Link
                    href={m.href}
                    className={`${cls} hover:border-accent hover:shadow-glow focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-text`}
                  >
                    {body}
                  </Link>
                ) : (
                  <div className={`${cls} opacity-80`}>{body}</div>
                )}
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
