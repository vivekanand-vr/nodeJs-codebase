# web — the learning platform

Next.js 16 (App Router) static site, deployed to GitHub Pages. See [`../PLATFORM_PLAN.md`](../PLATFORM_PLAN.md) for the full plan.

> ⚠️ Next.js 16 differs from older versions — read `node_modules/next/dist/docs/` before changing framework code (see `AGENTS.md`).

## Scripts

| Command                                       | What it does                                                                                                           |
| --------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| `npm run extract`                             | Parse the lesson files into `content/generated/` (runs automatically before `dev` and `build`)                         |
| `npm run dev`                                 | Dev server at http://localhost:3000                                                                                    |
| `npm run build`                               | Static export to `out/`                                                                                                |
| `npm run preview`                             | Serve `out/` at http://localhost:4173                                                                                  |
| `npm run lint` / `typecheck` / `format:check` | Quality gates (same as CI)                                                                                             |
| `npm test`                                    | Vitest unit tests (jsdom)                                                                                              |
| `npm run monaco`                              | Copy Monaco into `public/monaco/` (runs before `dev` and `build`; skipped when up to date)                             |
| `npm run verify:questions`                    | Run every Guess the Output question and fail if its answer differs from the real output; `-- --report` prints coverage |
| `npm run verify:quiz`                         | Check every quiz question (structure, real output, TypeScript errors); `-- --report` prints coverage                   |
| `npm run verify:snippets`                     | Run every runnable lesson section in Node workers; `-- --report` lists `// Output` mismatches                          |
| `npm run test:e2e`                            | Playwright against `out/` — run `npm run build` first; first time: `npx playwright install chromium`                   |

## Notes

- **GitHub Pages base path**: CI sets `PAGES_BASE_PATH` (e.g. `/nodeJs-codebase`). `next/link` handles it; wrap raw asset URLs with `withBase()` from `src/lib/base-path.ts`.
- **Static export limits**: no `cacheComponents`/`partialPrefetching`, server actions, route handlers using `Request`, cookies, rewrites/redirects; dynamic routes need `generateStaticParams()`.
- **Theme**: `<html data-theme>` is set before first paint by an inline script (`src/lib/theme/theme-script.ts`); tokens live in `globals.css` and `src/lib/theme/tokens.ts` (a test keeps them in sync and checks WCAG contrast).
- **Storage**: every key is `jslearn:v<schema>:<name>` (`src/lib/site.ts`) so a rename never migrates user data.
- **Content**: lesson files in the repo root stay the source of truth. `content/curriculum.ts` decides where each one appears (track → module → lesson). `scripts/extract-lessons.ts` parses them with `src/lib/content/parse-lesson.ts` into gitignored JSON, which the pages read at build time via `src/lib/content/course.ts`. Adding a lesson means adding its file and one curriculum entry; `src/lib/content/corpus.test.ts` checks every file parses cleanly.
- **Sandbox**: `src/lib/sandbox/` runs user code in a fresh Worker per run (`runner.ts` → `sandbox.worker.ts` → `harness.ts`). The same harness runs under Node via `scripts/sandbox/node-runner.ts`, which the unit tests and `verify:snippets` use. Console output goes through `format.ts`, a port of Node's `util.inspect`; keep it byte-identical to Node (`format.test.ts` compares against `node:util`).
- **Runnable sections**: `src/lib/content/runnable.ts` builds each section's program at extract time and marks Node/DOM/React-only sections as view-only. If a lesson snippet stops running, check `npm run verify:snippets`.
- **Simulated Node**: `src/lib/sandbox/node/` stands in for Node's built-in modules and Express. `runnable.ts` marks a section `node` when every module it loads is simulated (`modules.ts`) and it uses nothing in `NODE_ONLY_RE`. `node scripts/verify-node-shim.ts` compares those sections with real Node; run it after changing the runtime.
- **Diagrams**: `npm run diagrams` draws the SVGs in `public/diagrams/` from `scripts/build-diagrams.mjs`. A lesson shows one with a comment line `![alt](../web/public/diagrams/<name>.svg)`.
- **Page sandbox**: sections that use the DOM get `run.dom` and run in an iframe (`src/lib/sandbox/dom/`). The code inside it is bundled by `npm run frame` into `public/sandbox/frame.js` (automatic before `dev` and `build`; rerun it after editing `frame.ts` or the harness while `dev` is running). Messages from the iframe are untrusted: `run-frame.ts` rebuilds each one.
- **Playground**: `src/lib/playground/`. Everything read from a link or storage goes through `normalizeContent`.
- **Command palette**: lessons come from `public/search.json`, written by `npm run extract`. Pages come from `src/lib/nav.ts`.
- **Sounds**: `src/lib/sound/sound.ts` picks at most one cue for each progress event.
- **Challenges**: `content/challenges/<moduleId>/<lesson>.ts`, or grouped by track in `content/challenges/wave1/` using the `c()` and `js` helpers from `define.ts` (no backticks or `${` inside a `js` template). Module boss challenges are in `boss.ts` (keep `BOSS_COUNT` in `src/lib/progress/achievements.ts` in step). TypeScript challenges (`wave2/`) use `t()`, whose `typeTests` are graded by the compiler; `e2e/types.spec.ts` checks the browser's checker agrees with `tsc`. All are registered in `content/challenges/index.ts`. `src/lib/content/challenges.test.ts` requires each solution to pass and each starter to fail.
- **Windows builds**: `scripts/fix-export-segments.mjs` runs after `next build` to work around a Next 16 export bug that nests RSC segment files on Windows.
- **Progress**: `src/lib/progress/`. `engine.ts` is a pure reducer: add a new XP source as an event there and test it in `engine.test.ts`. `store.ts` persists it to `jslearn:v1:profile` and `jslearn:v1:progress`. Anything read from storage or a backup goes through `schema.ts#normalize`. A schema change bumps `SCHEMA_VERSION`, adds a `migrate` step and adds a test. UI that reads progress must render only after `useHydrated()`, so it matches the static HTML.
- **Guess the Output**: `content/questions/guess-output/<topic>.ts` (one file per topic, authored with the `q(difficulty, code, answer, [3 wrong options], explanation)` helper from `define.ts`) and `src/lib/guess/`. Every question is a multiple-choice quiz, so nothing a learner types ever has to be graded. Each option is the exact console output, and `npm run verify:questions` (in CI) runs the code through the real sandbox harness and fails if the answer differs. Add a topic by creating its file, then add it to `index.ts`, `topics.ts` and `TOPIC_IDS` in `types.ts`. Scoring, the round state machine, selection and spaced repetition are pure and unit-tested (`scoring.ts`, `session.ts`, `select.ts`, `srs.ts`). `scripts/seed-guess-output.ts` mines lesson `// Output:` comments into drafts (`content/generated/question-drafts.json`) to speed up authoring.
- **Quiz**: `content/questions/quiz/<track>.ts` (authored with the helpers in `define.ts`: one `lesson(key)` block per lesson, at least 3 questions each) and `src/lib/quiz/`. The first 3 questions of a lesson are its mini-check. Run `npm run verify:quiz` after editing. Question ids are positional (`qz-<file>-<nnn>`) and saved in learners' review decks, so **add new questions at the end of a file** instead of inserting or reordering.
- **Icons**: [lucide-react](https://lucide.dev) only, no emoji. Plain-data modules (badges in `achievements.ts`, game modes in `guess/config.ts`) store an icon _name_ from `src/lib/icons.ts`, and `src/components/ui/Icon.tsx` renders it. To add one, list it in both files.
- **Navigation**: `src/components/layout/Sidebar.tsx` replaces the old top navbar. It is a floating card on the left on large screens and a top bar with a fold-out menu on small ones. Add pages to `NAV_ITEMS`.
