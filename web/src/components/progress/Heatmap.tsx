"use client";
/** GitHub-style activity heatmap: XP per day for the last 53 weeks (§9.8). */
import { addDays, dateKey, parseDateKey, type DateKey } from "@/lib/progress/dates";

const LEVELS = [0, 1, 20, 50, 100]; // XP thresholds for the 5 shades
const shade = (xp: number) => LEVELS.filter((t) => xp >= t).length - 1;
const OPACITY = [0, 0.3, 0.55, 0.8, 1];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export function heatmapDays(today: DateKey): DateKey[] {
  const dow = parseDateKey(today).getDay(); // weeks run Sunday → Saturday
  const start = addDays(today, -(52 * 7 + dow));
  const days: DateKey[] = [];
  for (let d = start; d <= today; d = addDays(d, 1)) days.push(d);
  return days;
}

export function Heatmap({ activity, now = new Date() }: { activity: Record<string, number>; now?: Date }) {
  const today = dateKey(now);
  const days = heatmapDays(today);
  const weeks: DateKey[][] = [];
  for (let i = 0; i < days.length; i += 7) weeks.push(days.slice(i, i + 7));
  const active = days.filter((d) => (activity[d] ?? 0) > 0);
  const total = active.reduce((n, d) => n + activity[d], 0);

  return (
    <figure className="flex flex-col gap-2">
      <div className="overflow-x-auto pb-1">
        <div
          role="img"
          aria-label={`${active.length} active days and ${total} XP in the last year`}
          className="inline-grid grid-flow-col gap-[3px]"
          style={{ gridTemplateRows: "auto repeat(7, 11px)" }}
        >
          {weeks.map((week, w) => {
            const first = parseDateKey(week[0]);
            const label = first.getDate() <= 7 ? MONTHS[first.getMonth()] : "";
            return [
              <span
                key={`m${w}`}
                className="h-4 w-[11px] overflow-visible font-mono text-[10px] whitespace-nowrap text-muted"
              >
                {label}
              </span>,
              ...week.map((d) => {
                const xp = activity[d] ?? 0;
                return (
                  <span
                    key={d}
                    title={`${xp} XP on ${d}`}
                    className={`size-[11px] rounded-[2px] ${xp ? "" : "bg-surface-2"} ${d === today ? "ring-1 ring-text/40" : ""}`}
                    style={xp ? { background: "var(--accent)", opacity: OPACITY[shade(xp)] } : undefined}
                  />
                );
              }),
            ];
          })}
        </div>
      </div>
      <figcaption className="flex items-center justify-between gap-3 text-xs text-muted">
        <span>
          {active.length} active {active.length === 1 ? "day" : "days"} · {total} XP in the last year
        </span>
        <span className="flex items-center gap-1" aria-hidden="true">
          Less
          {OPACITY.map((o, i) => (
            <span
              key={i}
              className={`size-[11px] rounded-[2px] ${i ? "" : "bg-surface-2"}`}
              style={i ? { background: "var(--accent)", opacity: o } : undefined}
            />
          ))}
          More
        </span>
      </figcaption>
    </figure>
  );
}
