"use client";

import {
  BookOpen,
  FlaskConical,
  House,
  Menu,
  RotateCcw,
  Target,
  Timer,
  UserRound,
  X,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { XpPill } from "@/components/progress/XpPill";
import { site } from "@/lib/site";
import { ThemeToggle } from "./ThemeToggle";

export const NAV_ITEMS: { href: string; label: string; icon: LucideIcon; soon?: string }[] = [
  { href: "/", label: "Home", icon: House },
  { href: "/learn/", label: "Learn", icon: BookOpen },
  { href: "/guess/", label: "Guess the Output", icon: Timer },
  { href: "/quiz/", label: "Quiz", icon: Target },
  { href: "/review/", label: "Review", icon: RotateCcw },
  { href: "/playground/", label: "Playground", icon: FlaskConical, soon: "Soon" },
  { href: "/profile/", label: "Profile", icon: UserRound },
];

const isActive = (pathname: string, href: string) => (href === "/" ? pathname === "/" : pathname.startsWith(href));

/**
 * Site navigation. On large screens it is a card that floats at the top left and stays in view
 * (it is only as tall as its content). On small screens it is a bar at the top whose links fold
 * out from a menu button. Each control exists once, and CSS order moves it between the two layouts.
 */
export function Sidebar() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  return (
    <aside className="sticky top-2 z-40 mt-2 lg:top-6 lg:mt-6 lg:w-60 lg:shrink-0 lg:self-start">
      <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-border bg-surface/90 p-3 shadow-lg backdrop-blur lg:flex-col lg:items-stretch lg:gap-4 lg:p-4">
        <Link
          href="/"
          onClick={() => setOpen(false)}
          className="order-1 flex flex-1 items-center gap-2.5 rounded-lg font-mono text-lg font-bold tracking-tight focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-text lg:flex-none"
        >
          <span
            aria-hidden="true"
            className="grid size-8 place-items-center rounded-lg bg-accent text-sm text-accent-contrast shadow-glow"
          >
            JS
          </span>
          <span className="leading-tight">{site.name}</span>
        </Link>

        <div className="order-2 lg:order-2">
          <XpPill />
        </div>

        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          aria-controls="site-menu"
          className="order-3 grid size-9 place-items-center rounded-lg border border-border text-muted hover:text-text focus-visible:outline-2 focus-visible:outline-accent-text lg:hidden"
        >
          {open ? <X aria-hidden="true" className="size-5" /> : <Menu aria-hidden="true" className="size-5" />}
          <span className="sr-only">{open ? "Close menu" : "Open menu"}</span>
        </button>

        <div
          id="site-menu"
          className={`order-4 basis-full flex-col gap-4 border-t border-border pt-3 lg:order-3 lg:flex lg:pt-4 ${open ? "flex" : "hidden"}`}
        >
          <nav aria-label="Main">
            <ul className="flex flex-col gap-1">
              {NAV_ITEMS.map(({ href, label, icon: ItemIcon, soon }) => {
                const active = !soon && isActive(pathname, href);
                return (
                  <li key={href}>
                    {soon ? (
                      <span
                        aria-disabled="true"
                        title="Coming in a later phase"
                        className="flex cursor-not-allowed items-center gap-3 rounded-lg px-3 py-2 text-sm text-muted/70"
                      >
                        <ItemIcon aria-hidden="true" className="size-4" />
                        {label}
                        <span className="ml-auto rounded-full bg-surface-2 px-2 py-0.5 font-mono text-[10px]">
                          {soon}
                        </span>
                      </span>
                    ) : (
                      <Link
                        href={href}
                        onClick={() => setOpen(false)}
                        aria-current={active ? "page" : undefined}
                        className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition focus-visible:outline-2 focus-visible:outline-accent-text ${
                          active
                            ? "bg-accent font-semibold text-accent-contrast"
                            : "text-muted hover:bg-surface-2 hover:text-text"
                        }`}
                      >
                        <ItemIcon aria-hidden="true" className="size-4" />
                        {label}
                      </Link>
                    )}
                  </li>
                );
              })}
            </ul>
          </nav>
          <div className="flex items-center justify-between gap-2 border-t border-border pt-3 lg:pt-4">
            <span className="text-xs text-muted">Theme</span>
            <ThemeToggle />
          </div>
        </div>
      </div>
    </aside>
  );
}
