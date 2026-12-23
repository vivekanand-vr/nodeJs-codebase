/**
 * Build step: read the repo's Module_* lesson files → web/content/generated/*.json
 *
 *   node scripts/extract-lessons.ts          (runs automatically before `dev` and `build`)
 *
 * Fails (exit 1) on missing source files or duplicate lesson slugs; warns about lesson files
 * that exist in Module_* folders but are not referenced by content/curriculum.ts.
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { dirname, extname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { curriculum } from "../content/curriculum.ts";
import { expectedOutputs, parseLessonSource } from "../src/lib/content/parse-lesson.ts";
import { buildSectionPrograms } from "../src/lib/content/runnable.ts";
import type {
  CourseIndex,
  CurriculumLesson,
  Language,
  LessonDoc,
  LessonExtra,
  LessonMeta,
  LessonSection,
  ModuleMeta,
  ParsedSection,
  Runtime,
  TrackMeta,
} from "../src/lib/content/types.ts";

const WEB = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const REPO = resolve(WEB, "..");
const OUT = join(WEB, "content", "generated");

const errors: string[] = [];
const read = (repoPath: string) => {
  const abs = join(REPO, repoPath);
  if (!existsSync(abs)) {
    errors.push(`Missing source file: ${repoPath}`);
    return null;
  }
  return readFileSync(abs, "utf8");
};

export function slugFromFile(path: string): string {
  const base = path.split("/").pop()!;
  return (
    base
      .replace(/^CH\s*\d+\s*-\s*/i, "")
      .replace(/^\d+-/, "")
      .replace(/(\.test)?\.(m?js|cjs|tsx?|json)$/, "")
      .replace(/&/g, "-and-")
      // keep compound names whole: JavaScript → javascript (not java-script)
      .replace(/JavaScript|CommonJS|NoSql|IndexedDB/g, (w) => w[0] + w.slice(1).toLowerCase())
      .replace(/^consolelog$/i, "console-log")
      .replace(/([a-z0-9])([A-Z])/g, "$1-$2")
      .replace(/[_\s]+/g, "-")
      .replace(/-+/g, "-")
      .toLowerCase()
  );
}

export function languageOf(path: string): Language {
  const ext = extname(path);
  if (ext === ".ts") return "ts";
  if (ext === ".tsx") return "tsx";
  if (ext === ".json") return "json";
  return "js";
}

function defaultRuntime(path: string, language: Language): Runtime {
  if (/^Module_(04|11)/.test(path)) return "node";
  if (/^Module_12/.test(path)) return "dom";
  if (language === "ts" || language === "tsx") return "ts";
  return "js";
}

function buildLesson(lesson: CurriculumLesson, moduleId: string, trackId: string): LessonDoc | null {
  if (lesson.project) {
    const { root, files, title, summary } = lesson.project;
    const projectFiles = files.flatMap((p) => {
      const code = read(`${root}/${p}`);
      return code == null ? [] : [{ path: p, language: languageOf(p), code: code.replace(/\r\n?/g, "\n").trimEnd() }];
    });
    const slug = lesson.slug ?? slugFromFile(root);
    return {
      key: `${moduleId}/${slug}`,
      slug,
      moduleId,
      trackId,
      title: lesson.title ?? title,
      chapter: null,
      runtime: lesson.runtime ?? "node",
      language: "ts",
      sourcePath: root,
      sectionCount: projectFiles.length,
      outputComments: 0,
      lines: projectFiles.reduce((n, f) => n + f.code.split("\n").length, 0),
      theory: [],
      preamble: "",
      sections: [],
      conclusion: [],
      extras: [],
      project: { root, summary, files: projectFiles },
    };
  }

  const sourcePath = lesson.source!;
  const raw = read(sourcePath);
  if (raw == null) return null;
  const parsed = parseLessonSource(raw);
  const language = languageOf(sourcePath);
  const slug = lesson.slug ?? slugFromFile(sourcePath);

  // A file without numbered sections (e.g. Module_04 servers) becomes one "Full source" section.
  const programs = buildSectionPrograms(raw, language);
  const withRun = (s: ParsedSection): LessonSection => ({
    ...s,
    run: programs.get(s.n)?.run ?? null,
    viewOnly: programs.get(s.n)?.viewOnly ?? null,
  });
  const sections = (
    parsed.sections.length || !parsed.preamble
      ? parsed.sections
      : [{ n: 1, title: "Full Source", code: parsed.preamble, expected: expectedOutputs(parsed.preamble) }]
  ).map(withRun);
  const preamble = parsed.sections.length ? parsed.preamble : "";

  const extras: LessonExtra[] = (lesson.extras ?? []).flatMap((extra) => {
    const extraRaw = read(extra.file);
    if (extraRaw == null) return [];
    const p = parseLessonSource(extraRaw);
    const extraPrograms = buildSectionPrograms(extraRaw, languageOf(extra.file));
    const picked = (extra.sections ? p.sections.filter((s) => extra.sections!.includes(s.n)) : p.sections).map(
      (s): LessonSection => ({
        ...s,
        run: extraPrograms.get(s.n)?.run ?? null,
        viewOnly: extraPrograms.get(s.n)?.viewOnly ?? null,
      }),
    );
    if (extra.sections && picked.length !== extra.sections.length)
      errors.push(`${extra.file}: sections ${extra.sections.join(",")} not all found (lesson ${moduleId}/${slug})`);
    return [
      { sourcePath: extra.file, title: p.title ?? extra.file, language: languageOf(extra.file), sections: picked },
    ];
  });

  return {
    key: `${moduleId}/${slug}`,
    slug,
    moduleId,
    trackId,
    title: lesson.title ?? parsed.title ?? slug,
    chapter: parsed.chapter ?? sourcePath.match(/\/(CH \d+)-/)?.[1] ?? null,
    runtime: lesson.runtime ?? defaultRuntime(sourcePath, language),
    language,
    sourcePath,
    sectionCount: sections.length,
    outputComments: parsed.outputComments,
    lines: raw.split("\n").length,
    theory: parsed.theory,
    preamble,
    sections,
    conclusion: parsed.conclusion,
    extras,
    project: null,
  };
}

const toMeta = (doc: LessonDoc): LessonMeta => ({
  key: doc.key,
  slug: doc.slug,
  moduleId: doc.moduleId,
  trackId: doc.trackId,
  title: doc.title,
  chapter: doc.chapter,
  runtime: doc.runtime,
  language: doc.language,
  sourcePath: doc.sourcePath,
  sectionCount: doc.sectionCount,
  outputComments: doc.outputComments,
  lines: doc.lines,
});

/** Lesson-like files in Module_* folders that the curriculum doesn't reference. */
function findOrphans(referenced: Set<string>): string[] {
  const orphans: string[] = [];
  const walk = (dir: string) => {
    for (const name of readdirSync(join(REPO, dir))) {
      const rel = `${dir}/${name}`;
      if (name === "node_modules" || /-demo$/.test(name) || name.startsWith(".")) continue;
      if (statSync(join(REPO, rel)).isDirectory()) {
        if (!rel.startsWith("Module_04")) walk(rel);
        continue;
      }
      if (/^CH\s*\d+.*\.(m?js|tsx?)$/.test(name) && !referenced.has(rel)) orphans.push(rel);
    }
  };
  for (const d of readdirSync(REPO).filter((d) => /^Module_\d+/.test(d))) walk(d);
  return orphans;
}

function main() {
  const tracks: TrackMeta[] = [];
  const docs: LessonDoc[] = [];
  const referenced = new Set<string>();
  const moduleIds = new Set<string>();

  curriculum.forEach((track, ti) => {
    const modules: ModuleMeta[] = track.modules.map((mod, mi) => {
      if (moduleIds.has(mod.id)) errors.push(`Duplicate module id: ${mod.id}`);
      moduleIds.add(mod.id);
      const slugs = new Set<string>();
      const lessons = mod.lessons.flatMap((lesson) => {
        if (lesson.source) referenced.add(lesson.source);
        const doc = buildLesson(lesson, mod.id, track.id);
        if (!doc) return [];
        if (slugs.has(doc.slug)) errors.push(`Duplicate lesson slug "${doc.slug}" in module ${mod.id}`);
        slugs.add(doc.slug);
        docs.push(doc);
        return [toMeta(doc)];
      });
      return {
        id: mod.id,
        number: `${ti + 1}.${mi + 1}`,
        title: mod.title,
        summary: mod.summary,
        trackId: track.id,
        lessons,
      };
    });
    tracks.push({
      id: track.id,
      number: ti + 1,
      title: track.title,
      level: track.level,
      summary: track.summary,
      prereqs: track.prereqs,
      modules,
    });
  });

  if (errors.length) {
    console.error(`✖ extract-lessons failed:\n  - ${errors.join("\n  - ")}`);
    process.exit(1);
  }

  const index: CourseIndex = {
    generatedAt: new Date().toISOString(),
    totals: {
      tracks: tracks.length,
      modules: tracks.reduce((n, t) => n + t.modules.length, 0),
      lessons: docs.length,
      sections: docs.reduce((n, d) => n + d.sectionCount, 0),
      outputComments: docs.reduce((n, d) => n + d.outputComments, 0),
    },
    tracks,
  };

  rmSync(OUT, { recursive: true, force: true });
  mkdirSync(join(OUT, "lessons"), { recursive: true });
  writeFileSync(join(OUT, "course.json"), JSON.stringify(index, null, 2));
  // the command palette loads this when it first opens
  const plain = (title: string) => title.replaceAll("`", "");
  const pages = index.tracks.flatMap((t) =>
    t.modules.flatMap((m) => [
      { title: plain(m.title), context: `Module ${m.number}`, href: `/learn/${m.id}/` },
      ...m.lessons.map((l) => ({ title: plain(l.title), context: plain(m.title), href: `/learn/${l.key}/` })),
    ]),
  );
  writeFileSync(join(WEB, "public", "search.json"), JSON.stringify(pages));
  for (const doc of docs) {
    mkdirSync(join(OUT, "lessons", doc.moduleId), { recursive: true });
    writeFileSync(join(OUT, "lessons", doc.moduleId, `${doc.slug}.json`), JSON.stringify(doc));
  }

  const t = index.totals;
  console.log(
    `✓ extracted ${t.lessons} lessons in ${t.modules} modules / ${t.tracks} tracks ` +
      `(${t.sections} sections, ${t.outputComments} // Output comments) → ${relative(WEB, OUT)}`,
  );
  const orphans = findOrphans(referenced);
  if (orphans.length)
    console.warn(`⚠ ${orphans.length} lesson file(s) not in the curriculum:\n  - ${orphans.join("\n  - ")}`);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
