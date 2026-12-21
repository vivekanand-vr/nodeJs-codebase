import { site } from "@/lib/site";

const MODES = [
  {
    title: "Learn",
    icon: "📚",
    text: "6 tracks · ~135 lessons from first variable to senior frontend & Node backend.",
    phase: "Phase 1",
  },
  {
    title: "Guess the Output",
    icon: "⏱️",
    text: "Timed rounds on coercion, the event loop, closures, this-binding and more.",
    phase: "Phase 4",
  },
  {
    title: "Quiz",
    icon: "🎯",
    text: "Pick a module, get random scored questions against the clock.",
    phase: "Phase 5",
  },
  {
    title: "Playground",
    icon: "🧪",
    text: "Run JS & TS in a sandboxed editor, right in the browser.",
    phase: "Phase 2",
  },
] as const;

export default function Home() {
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
        <div className="flex flex-wrap gap-3">
          <span
            className="inline-flex h-11 items-center rounded-lg bg-accent px-5 font-semibold text-accent-contrast shadow-glow"
            aria-disabled="true"
          >
            Start learning — coming soon
          </span>
          <span className="inline-flex h-11 items-center rounded-lg border border-border bg-surface px-5 text-muted">
            Take the placement quiz
          </span>
        </div>
      </section>

      <section aria-labelledby="modes-heading" className="flex flex-col gap-4">
        <h2 id="modes-heading" className="text-sm font-semibold uppercase tracking-wider text-muted">
          Game modes
        </h2>
        <ul className="grid gap-4 sm:grid-cols-2">
          {MODES.map((m) => (
            <li
              key={m.title}
              className="group flex flex-col gap-2 rounded-xl border border-border bg-surface p-5 transition hover:border-accent hover:shadow-glow"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-semibold">
                  <span aria-hidden="true" className="mr-2">
                    {m.icon}
                  </span>
                  {m.title}
                </h3>
                <span className="rounded-full bg-surface-2 px-2.5 py-0.5 font-mono text-xs text-muted">{m.phase}</span>
              </div>
              <p className="text-sm text-muted">{m.text}</p>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
