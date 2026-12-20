/*
 * ============================================================
 *  CH 10 - Dates, Time Zones & the Intl API
 * ============================================================
 *
 *  THEORY:
 *  -------
 *  A Date object stores ONE number: milliseconds since the Unix epoch
 *  (1970-01-01T00:00:00Z, UTC). Everything else — year, hour, weekday —
 *  is COMPUTED from that number, either in the machine's LOCAL time zone
 *  (getHours) or in UTC (getUTCHours).
 *
 *  FAMOUS PITFALLS:
 *  ┌───────────────────────────────────┬──────────────────────────────┐
 *  │ Months are 0-based                │ new Date(2025, 0, 1) = Jan 1 │
 *  │ Days of week: 0 = Sunday          │ getDay()                     │
 *  │ getDate() vs getDay()             │ day of month vs weekday      │
 *  │ Date objects are MUTABLE          │ setDate() changes in place   │
 *  │ "2025-01-15" parses as UTC,       │ but "2025-01-15T10:00" parses│
 *  │                                   │ as LOCAL time                │
 *  │ Invalid dates don't throw         │ getTime() → NaN              │
 *  └───────────────────────────────────┴──────────────────────────────┘
 *
 *  BEST PRACTICES:
 *  ---------------
 *  - Store & transmit timestamps in UTC (ISO 8601 strings or epoch ms).
 *  - Convert to local time only for DISPLAY, using Intl.DateTimeFormat.
 *  - For heavy date math consider date-fns / Luxon, or the new
 *    `Temporal` API where your runtime supports it.
 * ============================================================
 */

// ─── 1. CREATING DATES ───────────────────────────────────────

const epoch = new Date(0);
console.log(epoch.toISOString());                 // Output: 1970-01-01T00:00:00.000Z

const fromIso = new Date("2025-03-15T10:30:00Z"); // Z = UTC
console.log(fromIso.getTime());                   // Output: 1742034600000

const utc = new Date(Date.UTC(2025, 0, 31));      // month 0 = January
console.log(utc.toISOString());                   // Output: 2025-01-31T00:00:00.000Z

const now = Date.now();                           // number, not a Date
console.log(typeof now);                          // Output: number

// ─── 2. READING PARTS (use UTC getters for deterministic output) ───

const d = new Date("2025-03-15T10:30:45Z");
console.log(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()); // Output: 2025 2 15
console.log(d.getUTCDay());   // Output: 6  (Saturday; 0 = Sunday)
console.log(d.getUTCHours(), d.getUTCMinutes(), d.getUTCSeconds()); // Output: 10 30 45

// ─── 3. DATE MATH ────────────────────────────────────────────

const DAY = 24 * 60 * 60 * 1000;
const start = new Date("2025-01-01T00:00:00Z");
const end = new Date("2025-03-01T00:00:00Z");
console.log((end - start) / DAY); // Output: 59  (subtraction coerces to numbers)

// Add days immutably (Dates are mutable — copy first!)
const addDays = (date, n) => {
  const copy = new Date(date);
  copy.setUTCDate(copy.getUTCDate() + n);
  return copy;
};
console.log(addDays(start, 45).toISOString()); // Output: 2025-02-15T00:00:00.000Z
console.log(start.toISOString());              // Output: 2025-01-01T00:00:00.000Z (unchanged)

// Overflow rolls over
console.log(new Date(Date.UTC(2025, 0, 32)).toISOString()); // Output: 2025-02-01T00:00:00.000Z

// Last day of a month: day 0 of the NEXT month
const lastOfFeb = new Date(Date.UTC(2024, 2, 0));
console.log(lastOfFeb.getUTCDate()); // Output: 29 (2024 is a leap year)

// ─── 4. COMPARING DATES ──────────────────────────────────────

const a = new Date("2025-01-01T00:00:00Z");
const b = new Date("2025-01-01T00:00:00Z");
console.log(a === b);                     // Output: false (different objects)
console.log(a.getTime() === b.getTime()); // Output: true
console.log(a < end);                     // Output: true (relational ops coerce)

// ─── 5. INVALID DATES ────────────────────────────────────────

const bad = new Date("not a date");
console.log(bad.getTime());                       // Output: NaN
console.log(String(bad));                         // Output: Invalid Date
const isValidDate = (x) => x instanceof Date && !Number.isNaN(x.getTime());
console.log(isValidDate(bad), isValidDate(a));    // Output: false true

// ─── 6. FORMATTING WITH Intl.DateTimeFormat ──────────────────

const meeting = new Date("2025-03-15T10:30:00Z");
const fmt = (locale, opts) => new Intl.DateTimeFormat(locale, { timeZone: "UTC", ...opts }).format(meeting);

console.log(fmt("en-US", { dateStyle: "medium" }));  // Output: Mar 15, 2025
console.log(fmt("en-GB", { dateStyle: "full" }));    // Output: Saturday, 15 March 2025
console.log(fmt("en-US", { timeStyle: "short" }));   // Output: 10:30 AM

// Same instant shown in different time zones
const inZone = (tz) =>
  new Intl.DateTimeFormat("en-GB", { timeZone: tz, hour: "2-digit", minute: "2-digit" }).format(meeting);
console.log(inZone("Asia/Kolkata"));     // Output: 16:00
console.log(inZone("America/New_York")); // Output: 06:30

// ─── 7. RELATIVE TIME ("3 days ago") ─────────────────────────

const rtf = new Intl.RelativeTimeFormat("en", { numeric: "auto" });
console.log(rtf.format(-1, "day"));  // Output: yesterday
console.log(rtf.format(3, "week"));  // Output: in 3 weeks

function timeAgo(date, nowMs = Date.now()) {
  const secs = Math.round((date.getTime() - nowMs) / 1000);
  const units = [["year", 31536000], ["month", 2592000], ["day", 86400], ["hour", 3600], ["minute", 60]];
  for (const [unit, size] of units) {
    if (Math.abs(secs) >= size) return rtf.format(Math.round(secs / size), unit);
  }
  return rtf.format(secs, "second");
}
console.log(timeAgo(new Date("2025-03-12T10:30:00Z"), meeting.getTime())); // Output: 3 days ago

// ─── 8. OTHER Intl HELPERS ───────────────────────────────────

console.log(new Intl.ListFormat("en", { type: "conjunction" }).format(["JS", "TS", "Node"]));
// Output: JS, TS, and Node
console.log(new Intl.PluralRules("en", { type: "ordinal" }).select(22)); // Output: two  (→ "22nd")

// ─── 9. SERIALISING DATES ────────────────────────────────────

console.log(JSON.stringify({ at: meeting })); // Output: {"at":"2025-03-15T10:30:00.000Z"}
// → Send ISO strings over APIs; parse them back with new Date(iso)
