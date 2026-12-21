# web — the learning platform

Next.js 16 (App Router) static site, deployed to GitHub Pages. See [`../PLATFORM_PLAN.md`](../PLATFORM_PLAN.md) for the full plan.

> ⚠️ Next.js 16 differs from older versions — read `node_modules/next/dist/docs/` before changing framework code (see `AGENTS.md`).

## Scripts

| Command                                       | What it does                                                                                         |
| --------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| `npm run dev`                                 | Dev server at http://localhost:3000                                                                  |
| `npm run build`                               | Static export to `out/`                                                                              |
| `npm run preview`                             | Serve `out/` at http://localhost:4173                                                                |
| `npm run lint` / `typecheck` / `format:check` | Quality gates (same as CI)                                                                           |
| `npm test`                                    | Vitest unit tests (jsdom)                                                                            |
| `npm run test:e2e`                            | Playwright against `out/` — run `npm run build` first; first time: `npx playwright install chromium` |

## Notes

- **GitHub Pages base path**: CI sets `PAGES_BASE_PATH` (e.g. `/nodeJs-codebase`). `next/link` handles it; wrap raw asset URLs with `withBase()` from `src/lib/base-path.ts`.
- **Static export limits**: no `cacheComponents`/`partialPrefetching`, server actions, route handlers using `Request`, cookies, rewrites/redirects; dynamic routes need `generateStaticParams()`.
- **Theme**: `<html data-theme>` is set before first paint by an inline script (`src/lib/theme/theme-script.ts`); tokens live in `globals.css` and `src/lib/theme/tokens.ts` (a test keeps them in sync and checks WCAG contrast).
- **Storage**: every key is `jslearn:v<schema>:<name>` (`src/lib/site.ts`) so a rename never migrates user data.
