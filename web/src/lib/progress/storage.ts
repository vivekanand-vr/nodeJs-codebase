/**
 * localStorage writes that survive a full quota (PLATFORM_PLAN.md §11.1): on
 * QuotaExceededError, drop the oldest half of the editor drafts (the only large, expendable
 * data) and retry once. Progress, question stats and history are small and never trimmed
 * (the history is capped by its own limit).
 */
import { storageKey } from "../site.ts";

export const KEYS = {
  profile: storageKey("profile"),
  progress: storageKey("progress"),
  drafts: storageKey("drafts"),
  questions: storageKey("questions"),
  history: storageKey("history"),
  dock: storageKey("dock"),
  playground: storageKey("playground"),
  /** set once the first-visit welcome is finished */
  welcome: storageKey("welcome"),
} as const;

const isQuotaError = (e: unknown) =>
  e instanceof DOMException && (e.name === "QuotaExceededError" || e.name === "NS_ERROR_DOM_QUOTA_REACHED");

/** Remove the oldest half of the stored drafts. Returns true if anything was freed. */
export function trimDrafts(storage: Storage): boolean {
  try {
    const raw = storage.getItem(KEYS.drafts);
    if (!raw) return false;
    const parsed = JSON.parse(raw) as { state?: { drafts?: Record<string, string> }; version?: number };
    const entries = Object.entries(parsed.state?.drafts ?? {});
    if (!entries.length) return false;
    const kept = Object.fromEntries(entries.slice(Math.ceil(entries.length / 2)));
    storage.setItem(KEYS.drafts, JSON.stringify({ ...parsed, state: { ...parsed.state, drafts: kept } }));
    return true;
  } catch {
    storage.removeItem(KEYS.drafts);
    return true;
  }
}

export function safeSetItem(key: string, value: string, storage: Storage = localStorage): boolean {
  try {
    storage.setItem(key, value);
    return true;
  } catch (e) {
    if (!isQuotaError(e)) throw e;
    if (key !== KEYS.drafts && trimDrafts(storage)) {
      try {
        storage.setItem(key, value);
        return true;
      } catch {
        /* fall through */
      }
    }
    console.warn(`[progress] storage is full; could not save ${key}`);
    return false;
  }
}
