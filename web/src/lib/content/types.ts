/**
 * Shapes shared by the curriculum (content/curriculum.ts), the extractor
 * (scripts/extract-lessons.ts) and the app. Type-only — safe for Node type stripping.
 */

export type Level = "beginner" | "intermediate" | "advanced";
export type Runtime = "js" | "ts" | "node" | "dom";
export type Language = "js" | "ts" | "tsx" | "json";

/* ── Curriculum (hand-written) ─────────────────────────────────────────────── */

/** A slice of another file shown under a lesson as "Interview gotchas". */
export interface ExtraSource {
  file: string; // repo-relative
  sections?: number[]; // omit = all sections
}

export interface CurriculumLesson {
  /** repo-relative path to the lesson file (kind "file") */
  source?: string;
  /** kind "project": several files rendered as a walkthrough */
  project?: { root: string; files: string[]; title: string; summary: string };
  /** override the slug derived from the filename */
  slug?: string;
  /** override the title parsed from the file header */
  title?: string;
  runtime?: Runtime;
  extras?: ExtraSource[];
}

export interface CurriculumModule {
  id: string;
  title: string;
  summary: string;
  lessons: CurriculumLesson[];
}

export interface CurriculumTrack {
  id: string;
  title: string;
  level: Level;
  summary: string;
  /** track ids that should be completed first (soft lock, Phase 3) */
  prereqs: string[];
  modules: CurriculumModule[];
}

/* ── Parsed theory (header / conclusion comments) ─────────────────────────── */

export type TheoryChunk =
  | { type: "p"; text: string }
  | { type: "list"; ordered: boolean; items: { text: string; sub: string[] }[] }
  | { type: "table"; text: string }
  | { type: "pre"; text: string }
  /** `![alt](…/diagrams/<name>.svg)` on a line of its own */
  | { type: "diagram"; name: string; alt: string };

export interface TheoryBlock {
  heading: string | null;
  chunks: TheoryChunk[];
}

export interface ParsedSection {
  n: number;
  title: string;
  code: string;
  /** `// Output: …` comments, in order */
  expected: string[];
}

/** Why a section can't run in the browser sandbox. */
export type ViewOnlyReason = "node" | "react" | "ts-compiler" | "module";

/** A self-contained program for one section (see src/lib/content/runnable.ts). */
export interface SectionRun {
  /** The lesson file with unrelated code blanked out; line numbers equal file line numbers. */
  program: string;
  /** 1-based program lines of the snippet's first and last displayed line */
  start: number;
  end: number;
  /** program lines whose console output is hidden (setup, dependencies) */
  muted: [number, number][];
  /** earlier sections this one borrows declarations from */
  deps: number[];
  /** runs on the simulated Node runtime */
  node?: boolean;
  /** runs in the preview iframe */
  dom?: boolean;
}

export interface LessonSection extends ParsedSection {
  run: SectionRun | null;
  viewOnly: ViewOnlyReason | null;
}

export interface ParsedFile {
  chapter: string | null; // "CH 01"
  title: string | null;
  theory: TheoryBlock[];
  /** code before the first numbered section (imports, setup) */
  preamble: string;
  sections: ParsedSection[];
  conclusion: TheoryBlock[];
  outputComments: number;
}

/* ── Generated output (content/generated) ─────────────────────────────────── */

export interface LessonMeta {
  key: string; // `${moduleId}/${slug}` — globally unique, used for progress later
  slug: string;
  moduleId: string;
  trackId: string;
  title: string;
  chapter: string | null;
  runtime: Runtime;
  language: Language;
  sourcePath: string;
  sectionCount: number;
  outputComments: number;
  lines: number;
}

export interface LessonExtra {
  sourcePath: string;
  title: string;
  language: Language;
  sections: LessonSection[];
}

export interface ProjectFile {
  path: string; // relative to the project root
  language: Language;
  code: string;
}

export interface LessonDoc extends LessonMeta {
  theory: TheoryBlock[];
  preamble: string;
  sections: LessonSection[];
  conclusion: TheoryBlock[];
  extras: LessonExtra[];
  project: { root: string; summary: string; files: ProjectFile[] } | null;
}

export interface ModuleMeta {
  id: string;
  number: string; // "1.1"
  title: string;
  summary: string;
  trackId: string;
  lessons: LessonMeta[];
}

export interface TrackMeta {
  id: string;
  number: number;
  title: string;
  level: Level;
  summary: string;
  prereqs: string[];
  modules: ModuleMeta[];
}

export interface CourseIndex {
  generatedAt: string;
  totals: { tracks: number; modules: number; lessons: number; sections: number; outputComments: number };
  tracks: TrackMeta[];
}
