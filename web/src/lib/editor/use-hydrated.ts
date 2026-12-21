import { useSyncExternalStore } from "react";

const noop = () => () => {};

/**
 * False during prerender and the hydration pass, true afterwards. Components that render
 * localStorage-backed state (drafts, dock) gate on it so the first client render matches
 * the static HTML.
 */
export function useHydrated(): boolean {
  return useSyncExternalStore(
    noop,
    () => true,
    () => false,
  );
}
