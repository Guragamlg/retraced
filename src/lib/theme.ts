export const THEMES = ["dark", "light", "high-contrast", "low-contrast"] as const;

export type ThemeId = (typeof THEMES)[number];

export const THEME_STORAGE_KEY = "retraced-theme";

export function isTheme(value: unknown): value is ThemeId {
  return typeof value === "string" && (THEMES as readonly string[]).includes(value);
}
