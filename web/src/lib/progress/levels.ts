/** Level curve and ranks (PLATFORM_PLAN.md §10.3). Level is derived from XP, never stored. */

export const MAX_LEVEL = 99;

/** Total XP needed to reach `level`: 100·(level−1)^1.5 → L2 100, L5 800, L10 2 700, L60 ≈ 45 000. */
export function xpForLevel(level: number): number {
  return level <= 1 ? 0 : Math.round(100 * (level - 1) ** 1.5);
}

export function levelForXp(xp: number): number {
  let level = 1;
  while (level < MAX_LEVEL && xp >= xpForLevel(level + 1)) level++;
  return level;
}

/** Where `xp` sits inside its level, for progress bars. */
export function levelProgress(xp: number) {
  const level = levelForXp(xp);
  const base = xpForLevel(level);
  const next = level >= MAX_LEVEL ? base : xpForLevel(level + 1);
  return { level, into: xp - base, span: Math.max(1, next - base), toNext: Math.max(0, next - xp) };
}

export const RANKS = [
  { level: 1, name: "Script Kiddie" },
  { level: 3, name: "Console Logger" },
  { level: 6, name: "Closure Crafter" },
  { level: 10, name: "Promise Keeper" },
  { level: 15, name: "Event Loop Whisperer" },
  { level: 21, name: "Type Wizard" },
  { level: 28, name: "Node Ninja" },
  { level: 36, name: "Frontend Architect" },
  { level: 45, name: "JS Legend" },
] as const;

export function rankFor(level: number): string {
  let name: string = RANKS[0].name;
  for (const r of RANKS) if (level >= r.level) name = r.name;
  return name;
}
