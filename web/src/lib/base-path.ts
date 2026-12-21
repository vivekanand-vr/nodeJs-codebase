/**
 * Prefix a root-relative asset path with the deploy base path (GitHub Pages serves the app
 * under /<repo-name>/). `next/link` and the router already do this; use `withBase` only for
 * raw URLs: <img src>, fetch("/content/..."), new Worker(...), iframes, downloads.
 */
export function withBase(path: string, base: string = process.env.NEXT_PUBLIC_BASE_PATH ?? ""): string {
  if (/^([a-z][a-z\d+.-]*:|\/\/)/i.test(path)) return path; // absolute URL / protocol-relative: leave alone
  const cleanBase = base.replace(/\/+$/, "");
  const cleanPath = path.startsWith("/") ? path : `/${path}`;
  return `${cleanBase}${cleanPath}`;
}
