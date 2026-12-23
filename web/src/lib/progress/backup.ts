/**
 * Export / import / reset (PLATFORM_PLAN.md §11.3). A backup is one JSON file holding every
 * `jslearn:` key plus a checksum over its data. Imports are checked (format, version,
 * checksum) and every known key is normalized before anything is written, so a damaged or
 * hand-edited file can't leave storage half-written or malformed.
 */
import { STORAGE_PREFIX, THEME_STORAGE_KEY } from "../site.ts";
import { normalizeHistory, normalizeStats } from "../guess/records.ts";
import { normalizeFiles } from "../playground/files.ts";
import { normalize, normalizeProfile, SCHEMA_VERSION } from "./schema.ts";
import { KEYS } from "./storage.ts";

export const BACKUP_FORMAT = "jslearn-backup";

export interface Backup {
  format: typeof BACKUP_FORMAT;
  version: number;
  exportedAt: string;
  data: Record<string, unknown>;
  checksum: string;
}

/** FNV-1a (32-bit) — detects truncation and edits; not a security measure. */
export function checksum(text: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16).padStart(8, "0");
}

const ours = (key: string) => key.startsWith(`${STORAGE_PREFIX}:`);

export function createBackup(storage: Storage, now = new Date()): Backup {
  const data: Record<string, unknown> = {};
  for (let i = 0; i < storage.length; i++) {
    const key = storage.key(i);
    if (!key || !ours(key)) continue;
    const raw = storage.getItem(key) ?? "";
    try {
      data[key] = JSON.parse(raw);
    } catch {
      data[key] = raw; // the theme key is a bare string
    }
  }
  return { format: BACKUP_FORMAT, version: SCHEMA_VERSION, exportedAt: now.toISOString(), data, checksum: checksum(JSON.stringify(data)) }; // prettier-ignore
}

export const backupFilename = (now = new Date()) => `jslearn-progress-${now.toISOString().slice(0, 10)}.json`;

export type ImportResult =
  { ok: true; entries: Record<string, string>; summary: string } | { ok: false; error: string };

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v);

/** Validate a backup file's text and turn it into the exact key → value pairs to write. */
export function parseBackup(text: string): ImportResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return { ok: false, error: "That file isn't valid JSON." };
  }
  if (!isObj(parsed) || parsed.format !== BACKUP_FORMAT || !isObj(parsed.data))
    return { ok: false, error: "That file isn't a progress backup." };
  if (typeof parsed.version !== "number" || parsed.version > SCHEMA_VERSION)
    return { ok: false, error: "That backup was made by a newer version of the site." };
  if (parsed.checksum !== checksum(JSON.stringify(parsed.data)))
    return { ok: false, error: "The backup is damaged or was edited (checksum mismatch)." };

  const data = parsed.data;
  const entries: Record<string, string> = {};
  const state = (key: string) => (isObj(data[key]) ? (data[key] as Obj).state : undefined);

  if (KEYS.profile in data || KEYS.progress in data) {
    const progress = state(KEYS.progress);
    const normalized = normalize({
      profile: state(KEYS.profile),
      ...(isObj(progress) ? progress : {}),
    });
    entries[KEYS.profile] = JSON.stringify({ state: normalizeProfile(normalized.profile), version: SCHEMA_VERSION });
    entries[KEYS.progress] = JSON.stringify({
      state: {
        lessons: normalized.lessons,
        placements: normalized.placements,
        guess: normalized.guess,
        quiz: normalized.quiz,
      },
      version: SCHEMA_VERSION,
    });
  }
  const questions = state(KEYS.questions);
  if (isObj(questions))
    entries[KEYS.questions] = JSON.stringify({ state: { stats: normalizeStats(questions.stats) }, version: SCHEMA_VERSION }); // prettier-ignore
  const history = state(KEYS.history);
  if (isObj(history))
    entries[KEYS.history] = JSON.stringify({ state: { sessions: normalizeHistory(history.sessions) }, version: SCHEMA_VERSION }); // prettier-ignore
  const drafts = state(KEYS.drafts);
  if (isObj(drafts) && isObj(drafts.drafts)) {
    const clean = Object.fromEntries(Object.entries(drafts.drafts).filter(([, v]) => typeof v === "string"));
    entries[KEYS.drafts] = JSON.stringify({ state: { drafts: clean }, version: 0 });
  }
  const dock = state(KEYS.dock);
  if (isObj(dock)) {
    const num = (v: unknown, lo: number, hi: number, d: number) =>
      typeof v === "number" && v >= lo && v <= hi ? Math.round(v) : d;
    entries[KEYS.dock] = JSON.stringify({ state: { height: num(dock.height, 200, 900, 360), fontSize: num(dock.fontSize, 11, 22, 14) }, version: 0 }); // prettier-ignore
  }
  const playground = state(KEYS.playground);
  if (isObj(playground)) {
    const files = normalizeFiles(playground.files);
    if (files.length)
      entries[KEYS.playground] = JSON.stringify({ state: { files, activeId: files[0].id }, version: 0 });
  }
  const theme = data[THEME_STORAGE_KEY];
  if (theme === "light" || theme === "dark" || theme === "system") entries[THEME_STORAGE_KEY] = theme;

  if (!Object.keys(entries).length) return { ok: false, error: "The backup has no progress in it." };
  const p = normalize({ profile: state(KEYS.profile), ...(isObj(state(KEYS.progress)) ? (state(KEYS.progress) as Obj) : {}) }); // prettier-ignore
  const done = Object.values(p.lessons).filter((l) => l.status === "completed").length;
  return { ok: true, entries, summary: `${p.profile.xp} XP · ${done} lessons completed` };
}

const PROGRESS_KEYS = [KEYS.profile, KEYS.progress, KEYS.drafts, KEYS.questions, KEYS.history];

/** Replace progress with the backup's (other keys of ours not in the backup are kept). */
export function applyBackup(entries: Record<string, string>, storage: Storage): void {
  for (const key of PROGRESS_KEYS) if (!(key in entries)) storage.removeItem(key);
  for (const [key, value] of Object.entries(entries)) storage.setItem(key, value);
}

/** Forget all progress, question stats, history and drafts. Playground files, the theme and the editor layout stay. */
export function resetProgress(storage: Storage): void {
  for (const key of PROGRESS_KEYS) storage.removeItem(key);
}
