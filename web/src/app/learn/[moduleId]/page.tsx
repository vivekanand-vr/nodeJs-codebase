import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { LessonBadge, TrackProgress } from "@/components/progress/CourseProgress";
import { Breadcrumbs, Chip, RuntimeBadge } from "@/components/ui/Badges";
import { allModules, getAdjacentModules, getModule, getTrack, lessonHref, moduleHref } from "@/lib/content/course";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { bossByModule, bossKey } from "../../../../content/challenges";
import { ChallengeList } from "@/components/lesson/ChallengeList";

export const dynamicParams = false; // static export: only the modules generated below exist

export function generateStaticParams() {
  return allModules().map((m) => ({ moduleId: m.id }));
}

export async function generateMetadata({ params }: PageProps<"/learn/[moduleId]">): Promise<Metadata> {
  const mod = getModule((await params).moduleId);
  return mod ? { title: `${mod.number} ${mod.title}`, description: mod.summary } : {};
}

export default async function ModulePage({ params }: PageProps<"/learn/[moduleId]">) {
  const mod = getModule((await params).moduleId);
  if (!mod) notFound();
  const track = getTrack(mod.trackId)!;
  const { prev, next } = getAdjacentModules(mod.id);
  const boss = bossByModule[mod.id];

  return (
    <div className="flex flex-col gap-8">
      <Breadcrumbs items={[{ label: "Learn", href: "/learn/" }, { label: track.title }, { label: mod.title }]} />

      <header className="flex flex-col gap-3">
        <span className="font-mono text-sm text-accent-text">
          Track {track.number} · Module {mod.number}
        </span>
        <h1 className="text-3xl font-bold tracking-tight">{mod.title}</h1>
        <p className="max-w-2xl text-muted">{mod.summary}</p>
        <TrackProgress title={mod.title} lessonKeys={mod.lessons.map((l) => l.key)} />
      </header>

      <ol className="flex flex-col gap-3">
        {mod.lessons.map((lesson, i) => (
          <li key={lesson.key}>
            <Link
              href={lessonHref(lesson)}
              className="group flex items-start gap-4 rounded-xl border border-border bg-surface p-4 transition hover:border-accent hover:shadow-glow focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-text"
            >
              <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-surface-2 font-mono text-sm text-muted group-hover:bg-accent group-hover:text-accent-contrast">
                {i + 1}
              </span>
              <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                <div className="flex items-start justify-between gap-3">
                  <h2 className="font-semibold group-hover:text-accent-text">{lesson.title}</h2>
                  <LessonBadge lessonKey={lesson.key} />
                </div>
                <div className="flex flex-wrap gap-2">
                  {lesson.chapter && <Chip>{lesson.chapter}</Chip>}
                  <RuntimeBadge runtime={lesson.runtime} />
                  <Chip>
                    {lesson.sectionCount} {lesson.sectionCount === 1 ? "section" : "sections"}
                  </Chip>
                  {lesson.outputComments > 0 && <Chip>{lesson.outputComments} outputs</Chip>}
                </div>
              </div>
            </Link>
          </li>
        ))}
      </ol>

      {boss && (
        <section aria-labelledby="boss-h" className="flex flex-col gap-4">
          <div className="flex flex-col gap-1">
            <h2 id="boss-h" className="text-xl font-semibold">
              Boss challenge
            </h2>
            <p className="text-sm text-muted">One bigger task that uses the whole module.</p>
          </div>
          <ChallengeList lessonKey={bossKey(mod.id)} lessonTitle={mod.title} challenges={[boss]} />
        </section>
      )}

      <nav aria-label="Modules" className="flex flex-wrap justify-between gap-3 border-t border-border pt-6 text-sm">
        {prev ? (
          <Link href={moduleHref(prev.id)} className="text-muted hover:text-accent-text">
            <ArrowLeft aria-hidden="true" className="mr-1 inline size-3.5 align-[-2px]" />
            {prev.number} {prev.title}
          </Link>
        ) : (
          <span />
        )}
        {next && (
          <Link href={moduleHref(next.id)} className="text-muted hover:text-accent-text">
            {next.number} {next.title}
            <ArrowRight aria-hidden="true" className="ml-1 inline size-3.5 align-[-2px]" />
          </Link>
        )}
      </nav>
    </div>
  );
}
