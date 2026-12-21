/**
 * Icon names used by plain-data modules (badges, game modes). They stay strings here so the
 * data has no React dependency; src/components/ui/Icon.tsx maps each one to a lucide-react icon.
 */
export const ICON_NAMES = [
  "Rocket", "FlaskConical", "FlaskRound", "GraduationCap", "BookOpen", "Landmark", "Star", "Puzzle",
  "CircleCheck", "Target", "Dumbbell", "Wrench", "Brain", "Sparkles", "WandSparkles", "Zap", "Snowflake",
  "Trophy", "Repeat", "Skull", "Sun", "CalendarCheck", "Flame", "Gem", "Goal", "Moon", "Award", "Medal",
  "Timer", "Heart", "ListOrdered",
] as const; // prettier-ignore

export type IconName = (typeof ICON_NAMES)[number];
