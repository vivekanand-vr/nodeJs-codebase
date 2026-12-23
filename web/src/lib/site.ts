/**
 * Single place for branding (the name was chosen in PLATFORM_PLAN.md §17). Everything
 * user-visible reads from here, so a rename is a one-line change.
 */
export const site = {
  name: "Event Loopers",
  tagline:
    "Master JavaScript and TypeScript by predicting what your code does — from your first variable to the last tick of the event loop.",
  description:
    "A gamified, in-browser course: theory, runnable snippets, coding challenges, Guess the Output and timed quizzes. Progress is saved locally.",
  author: {
    name: "Vivekanand Vernekar",
    url: "https://github.com/vivekanand-vr",
    portfolio: "https://vivekanand-vr.netlify.app",
    linkedin: "https://www.linkedin.com/in/vivekanand-vernekar",
  },
  repo: "https://github.com/vivekanand-vr/nodeJs-codebase",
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
