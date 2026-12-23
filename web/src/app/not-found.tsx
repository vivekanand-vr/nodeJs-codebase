import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <div className="flex flex-col items-start gap-5 py-16">
      <p className="font-mono text-sm text-accent-text">404</p>
      <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
        This page is <span className="highlight font-mono">undefined</span>
      </h1>
      <p className="text-muted">The link may be old. The course map lists every lesson.</p>
      <Link href="/learn/" className="rounded-lg bg-accent px-5 py-2 font-semibold text-accent-contrast">
        Open the course map
      </Link>
    </div>
  );
}
