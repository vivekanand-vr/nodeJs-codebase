/**
 * Design tokens (PLATFORM_PLAN.md §12.1). `globals.css` declares the same values as CSS
 * variables; `tokens.test.ts` keeps the two in sync and enforces WCAG contrast.
 */
export type ThemeName = "dark" | "light";

export const tokens = {
  dark: {
    bg: "#0A0A0B",
    surface: "#141416",
    "surface-2": "#1C1C20",
    border: "#2A2A30",
    text: "#F2F2F0",
    "text-muted": "#A1A19A",
    accent: "#E6FF00",
    "accent-text": "#E6FF00",
    "accent-contrast": "#0A0A0B",
    success: "#3DFF9A",
    danger: "#FF4D6D",
    info: "#4DD8FF",
  },
  light: {
    bg: "#FFFDF0",
    surface: "#FFFFFF",
    "surface-2": "#FFF8D6",
    border: "#EDE3B0",
    text: "#17170F",
    "text-muted": "#5C5A45",
    accent: "#FFE600",
    "accent-text": "#7A6A00",
    "accent-contrast": "#17170F",
    success: "#0F9D58",
    danger: "#D62846",
    info: "#0277BD",
  },
} as const satisfies Record<ThemeName, Record<string, `#${string}`>>;

export type TokenName = keyof (typeof tokens)["dark"];

/** Text/background pairs that must meet WCAG AA. [foreground, background, minimum ratio] */
export const contrastPairs: ReadonlyArray<[TokenName, TokenName, number]> = [
  ["text", "bg", 4.5],
  ["text", "surface", 4.5],
  ["text", "surface-2", 4.5],
  ["text-muted", "bg", 4.5],
  ["text-muted", "surface", 4.5],
  ["accent-text", "bg", 4.5],
  ["accent-text", "surface", 4.5],
  ["accent-contrast", "accent", 4.5], // label on a neon button
];

function channel(hex: string, i: number) {
  const v = parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16) / 255;
  return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
}
export function luminance(hex: string) {
  return 0.2126 * channel(hex, 0) + 0.7152 * channel(hex, 1) + 0.0722 * channel(hex, 2);
}
export function contrastRatio(a: string, b: string) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}
