import { Star } from "lucide-react";

/** "★ 8": a filled star and a count, read as "8 stars". */
export function StarCount({ stars, className = "" }: { stars: number; className?: string }) {
  return (
    <span
      role="img"
      aria-label={`${stars} stars`}
      className={`inline-flex items-center gap-1 text-accent-text ${className}`}
    >
      <Star aria-hidden="true" className="size-[1em] fill-current" />
      {stars}
    </span>
  );
}
