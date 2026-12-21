import Link from "next/link";
import { site } from "@/lib/site";
import { NavLink } from "./NavLink";
import { ThemeToggle } from "./ThemeToggle";

export const NAV_ITEMS = [
  { href: "/learn/", label: "Learn", ready: true },
  { href: "/guess/", label: "Guess the Output", ready: false },
  { href: "/quiz/", label: "Quiz", ready: false },
  { href: "/playground/", label: "Playground", ready: false },
] as const;

export function Navbar() {
  return (
    <header className="sticky top-0 z-40 border-b border-border bg-bg/80 backdrop-blur">
      <nav aria-label="Main" className="mx-auto flex h-14 max-w-6xl items-center gap-6 px-4 sm:px-6">
        <Link href="/" className="flex items-center gap-2 font-mono text-lg font-bold tracking-tight">
          <span
            aria-hidden="true"
            className="grid size-7 place-items-center rounded-md bg-accent text-sm text-accent-contrast shadow-glow"
          >
            JS
          </span>
          <span>{site.name}</span>
        </Link>
        <ul className="hidden items-center gap-1 md:flex">
          {NAV_ITEMS.map((item) => (
            <li key={item.href}>
              {item.ready ? (
                <NavLink href={item.href}>{item.label}</NavLink>
              ) : (
                <span
                  className="cursor-not-allowed rounded-md px-3 py-1.5 text-sm text-muted/70"
                  title="Coming in a later phase"
                  aria-disabled="true"
                >
                  {item.label}
                </span>
              )}
            </li>
          ))}
        </ul>
        <div className="ml-auto flex items-center gap-3">
          <span
            className="hidden rounded-full border border-border bg-surface px-3 py-1 font-mono text-xs text-muted sm:inline"
            aria-label="Level 1, 0 XP"
          >
            LV 1 · 0 XP
          </span>
          <ThemeToggle />
        </div>
      </nav>
    </header>
  );
}
