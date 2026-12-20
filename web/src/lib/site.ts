/**
 * Single place for branding. The final name is still TBD (see PLATFORM_PLAN.md §17),
 * so everything user-visible reads from here and a rename is a one-line change.
 */
export const site = {
  name: "JSMastery",
  tagline: "Learn JavaScript & TypeScript by playing — from first variable to senior engineer.",
  description:
    "A gamified, in-browser course: theory, runnable snippets, coding challenges, Guess the Output and timed quizzes. Progress is saved locally.",
} as const;

/**
 * Brand-neutral localStorage prefix, so renaming the platform never migrates user data.
 * Keys follow `jslearn:v<schema>:<name>` (PLATFORM_PLAN.md §11.1).
 */
export const STORAGE_PREFIX = "jslearn";
export const STORAGE_VERSION = 1;

export const storageKey = (name: string) => `${STORAGE_PREFIX}:v${STORAGE_VERSION}:${name}`;

/** Theme preference lives outside the versioned schema: it must be readable by the pre-paint script. */
export const THEME_STORAGE_KEY = `${STORAGE_PREFIX}:theme`;
