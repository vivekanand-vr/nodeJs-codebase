import { TrackLock } from "@/components/quiz/TrackLock";
import type { Metadata } from "next";
import Link from "next/link";
import { ModuleProgress, TrackProgress } from "@/components/progress/CourseProgress";
import { LevelBadge } from "@/components/ui/Badges";
import { getCourse, getTrack, moduleHref } from "@/lib/content/course";

export const metadata: Metadata = {
  title: "Course map",
  description: "Every track, module and lesson — from complete beginner to senior engineer.",
};

export default function CourseMapPage() {
  const course = getCourse();
  const { totals } = course;

  const refs = course.tracks.map((t) => ({
    id: t.id,
    prereqs: t.prereqs,
    lessonKeys: t.modules.flatMap((m) => m.lessons.map((l) => l.key)),
  }));
  return (
    <div className="flex flex-col gap-12">
      <header className="flex flex-col gap-3">
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
          <span className="highlight">Course map</span>
        </h1>
        <p className="max-w-2xl text-muted">
          {totals.tracks} tracks · {totals.modules} modules · {totals.lessons} lessons · {totals.sections} runnable
          sections. Follow the tracks in order, or jump to what you need.
        </p>
      </header>

      {course.tracks.map((track) => (
        <section key={track.id} aria-labelledby={`track-${track.id}`} className="flex flex-col gap-5">
          <div className="flex flex-col gap-2">
            <div className="flex flex-wrap items-center gap-3">
              <span className="font-mono text-sm text-accent-text">Track {track.number}</span>
              <LevelBadge level={track.level} />
              {track.prereqs.length > 0 && (
                <span className="text-xs text-muted">
                  after {track.prereqs.map((id) => getTrack(id)?.title ?? id).join(", ")}
                </span>
              )}
            </div>
            <h2 id={`track-${track.id}`} className="text-2xl font-semibold">
              {track.title}
            </h2>
            <p className="max-w-3xl text-muted">{track.summary}</p>
            <TrackLock
              track={refs.find((r) => r.id === track.id)!}
              all={refs}
              modules={track.prereqs.flatMap((id) => getTrack(id)?.modules.map((m) => m.id) ?? [])}
              after={track.prereqs.map((id) => getTrack(id)?.title ?? id).join(", ")}
            />
            <TrackProgress title={track.title} lessonKeys={track.modules.flatMap((m) => m.lessons.map((l) => l.key))} />
          </div>

          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {track.modules.map((mod) => (
              <li key={mod.id}>
                <Link
                  href={moduleHref(mod.id)}
                  className="group flex h-full flex-col gap-2 rounded-xl border border-border bg-surface p-4 transition hover:border-accent hover:shadow-glow focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-text"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs text-muted">{mod.number}</span>
                    <span className="font-mono text-xs text-muted">
                      {mod.lessons.length} {mod.lessons.length === 1 ? "lesson" : "lessons"}
                    </span>
                  </div>
                  <h3 className="font-semibold group-hover:text-accent-text">{mod.title}</h3>
                  <p className="text-sm text-muted">{mod.summary}</p>
                  <ModuleProgress title={mod.title} lessonKeys={mod.lessons.map((l) => l.key)} />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
