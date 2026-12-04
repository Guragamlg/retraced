export const LANGUAGE_MODES = ["standard", "simple"] as const;

export type LanguageMode = (typeof LANGUAGE_MODES)[number];

export const LANGUAGE_STORAGE_KEY = "retraced-language";

export function isLanguageMode(value: unknown): value is LanguageMode {
  return value === "standard" || value === "simple";
}

/**
 * Selects between the technical copy and the plain language copy.
 *
 * Every call site passes a short object of both variants rather than branching
 * through ternaries, so a missing simple variant is a type error instead of a
 * silent gap in the interface.
 */
export function pick<T>(mode: LanguageMode, variants: { standard: T; simple: T }): T {
  return mode === "simple" ? variants.simple : variants.standard;
}
