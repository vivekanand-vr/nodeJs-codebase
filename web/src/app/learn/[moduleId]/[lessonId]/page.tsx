import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { challengesFor } from "../../../../../content/challenges";
import { ChallengeList } from "@/components/lesson/ChallengeList";
import { LessonChecklist, LessonStatus, LessonTracker, ReadMarker } from "@/components/progress/LessonProgress";
import { CodeBlock } from "@/components/lesson/CodeBlock";
import { ProjectExplorer } from "@/components/lesson/ProjectExplorer";
import { SnippetRunner } from "@/components/lesson/SnippetRunner";
import { Theory } from "@/components/lesson/Theory";
import { Breadcrumbs, Chip, RuntimeBadge } from "@/components/ui/Badges";
import type { LessonReq } from "@/lib/progress/engine";
import {
  allLessons,
  getAdjacentLessons,
  getLesson,
  getModule,
  getTrack,
  lessonHref,
  moduleHref,
} from "@/lib/content/course";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { MiniCheck } from "@/components/quiz/MiniCheck";
import { miniCheckFor } from "@/lib/quiz/mini-check";

export const dynamicParams = false;

export function generateStaticParams() {
  return allLessons().map((l) => ({ moduleId: l.moduleId, lessonId: l.slug }));
}

export async function generateMetadata({ params }: PageProps<"/learn/[moduleId]/[lessonId]">): Promise<Metadata> {
  const { moduleId, lessonId } = await params;
  const lesson = getLesson(moduleId, lessonId);
  return lesson ? { title: lesson.title, description: `${getModule(moduleId)?.title} · ${lesson.title}` } : {};
}

const sectionId = (n: number) => `s-${n}`;

export default async function LessonPage({ params }: PageProps<"/learn/[moduleId]/[lessonId]">) {
  const { moduleId, lessonId } = await params;
  const lesson = getLesson(moduleId, lessonId);
  if (!lesson) notFound();
  const mod = getModule(moduleId)!;
  const track = getTrack(lesson.trackId)!;
  const { prev, next } = getAdjacentLessons(lesson.key);
  const challenges = challengesFor(lesson.key);
  const miniCheck = await miniCheckFor(lesson.key);
  const runLanguage = (l: string) => (l === "js" ? "js" : "ts");
  const req: LessonReq = {
    key: lesson.key,
    moduleId: mod.id,
    hasRunnable: [...lesson.sections, ...lesson.extras.flatMap((e) => e.sections)].some((s) => s.run),
    challenges: challenges.map((c) => ({ id: c.id, difficulty: c.difficulty })),
    moduleLessons: mod.lessons.map((l) => l.key),
    miniCheck: miniCheck.map((i) => i.q.id),
  };

  const toc = [
    ...(lesson.theory.length ? [{ id: "theory", label: "Theory" }] : []),
    ...(lesson.project ? [{ id: "project", label: "Project files" }] : []),
    ...lesson.sections.map((s) => ({ id: sectionId(s.n), label: `${s.n}. ${s.title}` })),
    ...(lesson.conclusion.length ? [{ id: "takeaways", label: "Key takeaways" }] : []),
    ...(miniCheck.length ? [{ id: "mini-check", label: "Mini-check" }] : []),
    ...(challenges.length ? [{ id: "challenges", label: "Challenges" }] : []),
    ...(lesson.extras.length ? [{ id: "gotchas", label: "Interview gotchas" }] : []),
  ];

  return (
    <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_240px]">
      <article className="flex min-w-0 flex-col gap-10">
        <LessonTracker req={req} />
        <header className="flex flex-col gap-4">
          <Breadcrumbs
            items={[
              { label: "Learn", href: "/learn/" },
              { label: `${mod.number} ${mod.title}`, href: moduleHref(mod.id) },
              { label: lesson.title },
            ]}
          />
          <span className="font-mono text-sm text-accent-text">{track.title}</span>
          <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">{lesson.title}</h1>
          <div className="flex flex-wrap gap-2">
            <LessonStatus lessonKey={lesson.key} />
            {lesson.chapter && <Chip>{lesson.chapter}</Chip>}
            <RuntimeBadge runtime={lesson.runtime} />
            <Chip>
              {lesson.sectionCount} {lesson.project ? "files" : "sections"}
            </Chip>
            <Chip>{lesson.lines} lines</Chip>
          </div>
          <p className="font-mono text-xs text-muted">
            Source: <span className="break-all">{lesson.sourcePath}</span>
          </p>
        </header>

        {lesson.theory.length > 0 && (
          <section
            id="theory"
            aria-labelledby="theory-h"
            className="scroll-mt-20 rounded-2xl border border-border bg-surface p-6"
          >
            <h2 id="theory-h" className="mb-5 text-xl font-semibold">
              Theory
            </h2>
            <Theory blocks={lesson.theory} />
          </section>
        )}

        {lesson.project && (
          <section id="project" aria-label="Project files" className="flex scroll-mt-20 flex-col gap-6">
            <p className="max-w-3xl leading-7 text-muted">{lesson.project.summary}</p>
            <ProjectExplorer
              files={lesson.project.files.map((file) => ({
                path: file.path,
                view: <CodeBlock code={file.code} language={file.language} label={file.path} />,
              }))}
            />
          </section>
        )}

        {lesson.preamble && <CodeBlock code={lesson.preamble} language={lesson.language} label="Setup" />}

        {lesson.sections.map((section) => (
          <section key={section.n} id={sectionId(section.n)} className="flex scroll-mt-20 flex-col gap-3">
            <h2 className="flex items-baseline gap-3 text-xl font-semibold">
              <span className="font-mono text-base text-accent-text">{String(section.n).padStart(2, "0")}</span>
              {section.title}
            </h2>
            <CodeBlock code={section.code} language={lesson.language}>
              <SnippetRunner
                id={`${lesson.key}#${section.n}`}
                title={`${section.n}. ${section.title}`}
                context={lesson.title}
                language={runLanguage(lesson.language)}
                run={section.run}
                viewOnly={section.viewOnly}
                expected={section.expected}
                lessonKey={lesson.key}
                snippetId={String(section.n)}
              />
            </CodeBlock>
          </section>
        ))}

        {lesson.conclusion.length > 0 && (
          <section
            id="takeaways"
            aria-labelledby="takeaways-h"
            className="scroll-mt-20 rounded-2xl border border-accent/40 bg-surface p-6 shadow-glow"
          >
            <h2 id="takeaways-h" className="mb-5 text-xl font-semibold">
              Key takeaways
            </h2>
            <Theory blocks={lesson.conclusion} />
          </section>
        )}

        {miniCheck.length > 0 && <MiniCheck lessonKey={lesson.key} items={miniCheck} />}

        {challenges.length > 0 && (
          <section id="challenges" aria-labelledby="challenges-h" className="flex scroll-mt-20 flex-col gap-4">
            <div className="flex flex-col gap-1">
              <h2 id="challenges-h" className="text-xl font-semibold">
                Challenges
              </h2>
              <p className="text-sm text-muted">Solve them in the editor — tests run right in your browser.</p>
            </div>
            <ChallengeList lessonKey={lesson.key} lessonTitle={lesson.title} challenges={challenges} />
          </section>
        )}

        {lesson.extras.length > 0 && (
          <section id="gotchas" aria-labelledby="gotchas-h" className="flex scroll-mt-20 flex-col gap-4">
            <h2 id="gotchas-h" className="text-xl font-semibold">
              Interview gotchas
            </h2>
            {lesson.extras.flatMap((extra) =>
              extra.sections.map((s) => (
                <CodeBlock
                  key={`${extra.sourcePath}-${s.n}`}
                  code={s.code}
                  language={extra.language}
                  label={`${extra.title} · ${s.title}`}
                >
                  <SnippetRunner
                    id={`${extra.sourcePath}#${s.n}`}
                    title={s.title}
                    context={extra.title}
                    language={runLanguage(extra.language)}
                    run={s.run}
                    viewOnly={s.viewOnly}
                    expected={s.expected}
                    lessonKey={lesson.key}
                    snippetId={`${extra.sourcePath}#${s.n}`}
                  />
                </CodeBlock>
              )),
            )}
          </section>
        )}

        <ReadMarker lessonKey={lesson.key} />
        <LessonChecklist req={req} />

        <nav aria-label="Lessons" className="grid gap-3 border-t border-border pt-6 sm:grid-cols-2">
          {prev ? (
            <Link
              href={lessonHref(prev)}
              className="flex flex-col rounded-xl border border-border bg-surface p-4 hover:border-accent"
            >
              <span className="text-xs text-muted">
                <ArrowLeft aria-hidden="true" className="mr-1 inline size-3.5 align-[-2px]" />
                Previous
              </span>
              <span className="font-medium">{prev.title}</span>
            </Link>
          ) : (
            <span />
          )}
          {next && (
            <Link
              href={lessonHref(next)}
              className="flex flex-col rounded-xl border border-border bg-surface p-4 text-right hover:border-accent"
            >
              <span className="text-xs text-muted">
                Next
                <ArrowRight aria-hidden="true" className="ml-1 inline size-3.5 align-[-2px]" />
              </span>
              <span className="font-medium">{next.title}</span>
            </Link>
          )}
        </nav>
      </article>

      <aside className="hidden lg:block">
        <nav
          aria-label="On this page"
          className="sticky top-6 flex max-h-[calc(100vh-3rem)] flex-col gap-2 overflow-y-auto"
        >
          <h2 className="font-mono text-xs uppercase tracking-wider text-muted">On this page</h2>
          <ol className="flex flex-col gap-1 border-l border-border text-sm">
            {toc.map((item) => (
              <li key={item.id}>
                <a
                  href={`#${item.id}`}
                  className="-ml-px block border-l border-transparent py-1 pl-3 break-words text-muted hover:border-accent hover:text-text [overflow-wrap:anywhere]"
                >
                  {item.label}
                </a>
              </li>
            ))}
          </ol>
        </nav>
      </aside>
    </div>
  );
}
