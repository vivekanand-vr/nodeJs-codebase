import "server-only";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { CourseIndex, LessonDoc, LessonMeta, ModuleMeta, TrackMeta } from "./types";

/**
 * Build-time access to content/generated (written by scripts/extract-lessons.ts).
 * Pages are statically exported, so this only ever runs during `next build` / `next dev`.
 */
const GENERATED = join(process.cwd(), "content", "generated");

let courseCache: CourseIndex | null = null;

export function getCourse(): CourseIndex {
  if (!courseCache) {
    try {
      courseCache = JSON.parse(readFileSync(join(GENERATED, "course.json"), "utf8")) as CourseIndex;
    } catch {
      throw new Error("content/generated/course.json not found — run `npm run extract` (it runs before dev/build).");
    }
  }
  return courseCache;
}

export function allModules(): ModuleMeta[] {
  return getCourse().tracks.flatMap((t) => t.modules);
}

export function allLessons(): LessonMeta[] {
  return allModules().flatMap((m) => m.lessons);
}

export function getTrack(id: string): TrackMeta | undefined {
  return getCourse().tracks.find((t) => t.id === id);
}

export function getModule(id: string): ModuleMeta | undefined {
  return allModules().find((m) => m.id === id);
}

export function getLesson(moduleId: string, slug: string): LessonDoc | undefined {
  if (!allLessons().some((l) => l.moduleId === moduleId && l.slug === slug)) return undefined;
  return JSON.parse(readFileSync(join(GENERATED, "lessons", moduleId, `${slug}.json`), "utf8")) as LessonDoc;
}

/** Previous / next lesson across the whole course (crosses module and track boundaries). */
export function getAdjacentLessons(key: string): { prev: LessonMeta | null; next: LessonMeta | null } {
  const lessons = allLessons();
  const i = lessons.findIndex((l) => l.key === key);
  return { prev: lessons[i - 1] ?? null, next: lessons[i + 1] ?? null };
}

export function getAdjacentModules(id: string): { prev: ModuleMeta | null; next: ModuleMeta | null } {
  const modules = allModules();
  const i = modules.findIndex((m) => m.id === id);
  return { prev: modules[i - 1] ?? null, next: modules[i + 1] ?? null };
}

export const lessonHref = (l: Pick<LessonMeta, "moduleId" | "slug">) => `/learn/${l.moduleId}/${l.slug}/`;
export const moduleHref = (id: string) => `/learn/${id}/`;
