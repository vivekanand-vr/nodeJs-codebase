import type { NextConfig } from "next";

/**
 * Static export for GitHub Pages.
 *
 * - `PAGES_BASE_PATH` is set by CI from `actions/configure-pages` (e.g. "/nodeJs-codebase").
 *   Locally it is empty, so the app runs at http://localhost:3000/.
 * - `cacheComponents` / `partialPrefetching` are intentionally OFF: they are not supported
 *   with `output: "export"` (see node_modules/next/dist/docs/app/guides/static-exports.md).
 */
const basePath = process.env.PAGES_BASE_PATH ?? "";

const nextConfig: NextConfig = {
  output: "export",
  basePath,
  trailingSlash: true, // GitHub Pages serves /learn/ → /learn/index.html without rewrites
  images: { unoptimized: true }, // the default image loader needs a server
  env: {
    NEXT_PUBLIC_BASE_PATH: basePath, // for raw asset URLs (next/link adds basePath itself)
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
