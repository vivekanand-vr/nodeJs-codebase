import Link from "next/link";
import type { Level, Runtime } from "@/lib/content/types";

const LEVEL_LABEL: Record<Level, string> = { beginner: "Beginner", intermediate: "Intermediate", advanced: "Advanced" };
const RUNTIME_LABEL: Record<Runtime, string> = {
  js: "JavaScript",
  ts: "TypeScript",
  node: "Node.js",
  dom: "Browser / DOM",
};

export function Chip({ children, tone = "muted" }: { children: React.ReactNode; tone?: "muted" | "accent" }) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 font-mono text-xs ${
        tone === "accent" ? "bg-accent text-accent-contrast" : "border border-border bg-surface-2 text-muted"
      }`}
    >
      {children}
    </span>
  );
}

export const LevelBadge = ({ level }: { level: Level }) => <Chip>{LEVEL_LABEL[level]}</Chip>;
export const RuntimeBadge = ({ runtime }: { runtime: Runtime }) => <Chip>{RUNTIME_LABEL[runtime]}</Chip>;

export function Breadcrumbs({ items }: { items: { label: string; href?: string }[] }) {
  return (
    <nav aria-label="Breadcrumb" className="text-sm text-muted">
      <ol className="flex flex-wrap items-center gap-1.5">
        {items.map((item, i) => (
          <li key={i} className="flex items-center gap-1.5">
            {i > 0 && <span aria-hidden="true">/</span>}
            {item.href ? (
              <Link href={item.href} className="hover:text-accent-text hover:underline">
                {item.label}
              </Link>
            ) : (
              <span aria-current="page" className="text-text">
                {item.label}
              </span>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}
