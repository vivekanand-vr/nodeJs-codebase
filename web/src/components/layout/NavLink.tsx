"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export function NavLink({ href, children }: { href: string; children: React.ReactNode }) {
  const pathname = usePathname();
  const active = pathname === href || pathname.startsWith(href);
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={`rounded-md px-3 py-1.5 text-sm transition hover:text-text focus-visible:outline-2 focus-visible:outline-accent-text ${
        active ? "bg-surface-2 font-medium text-accent-text" : "text-muted"
      }`}
    >
      {children}
    </Link>
  );
}
