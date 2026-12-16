"use client";

import * as React from "react";
import {
  LANGUAGE_MODES,
  LANGUAGE_STORAGE_KEY,
  isLanguageMode,
  pick,
  type LanguageMode,
} from "@/lib/language";

type LanguageContextValue = {
  /** "standard" keeps the technical register, "simple" turns on the guide. */
  mode: LanguageMode;
  simple: boolean;
  setMode: (mode: LanguageMode) => void;
  toggleSimple: () => void;
  /** Chooses between two copy variants for the active mode. */
  t: <T>(variants: { standard: T; simple: T }) => T;
  resolvedList: readonly LanguageMode[];
};

const LanguageContext = React.createContext<LanguageContextValue | null>(null);

function applyMode(mode: LanguageMode) {
  const root = document.documentElement;
  root.dataset.language = mode;
}

export function LanguageProvider({
  children,
  initialMode = "standard",
}: {
  children: React.ReactNode;
  /**
   * Overrides the mode used for the very first render. The document bootstrap
   * and localStorage decide the real value on the client; this exists so the
   * simple register can be rendered and asserted without a browser.
   */
  initialMode?: LanguageMode;
}) {
  const [mode, setModeState] = React.useState<LanguageMode>(initialMode);

  // The inline bootstrap in the document head already wrote data-language, so
  // the first paint matches storage. Reading it back keeps React in agreement
  // without a second flash.
  React.useEffect(() => {
    let resolved: LanguageMode = initialMode;
    try {
      const stored = window.localStorage.getItem(LANGUAGE_STORAGE_KEY);
      if (isLanguageMode(stored)) resolved = stored;
    } catch {
      // Storage blocked. The injected or default mode stands.
    }
    setModeState(resolved);
    applyMode(resolved);
  }, [initialMode]);

  const setMode = React.useCallback((next: LanguageMode) => {
    setModeState(next);
    applyMode(next);
    try {
      window.localStorage.setItem(LANGUAGE_STORAGE_KEY, next);
    } catch {
      // Storage can be blocked in private modes. The in-memory mode still works.
    }
  }, []);

  React.useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key !== LANGUAGE_STORAGE_KEY) return;
      if (isLanguageMode(event.newValue)) {
        setModeState(event.newValue);
        applyMode(event.newValue);
      }
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  const value = React.useMemo<LanguageContextValue>(
    () => ({
      mode,
      simple: mode === "simple",
      setMode,
      toggleSimple: () => setMode(mode === "simple" ? "standard" : "simple"),
      t: (variants) => pick(mode, variants),
      resolvedList: LANGUAGE_MODES,
    }),
    [mode, setMode],
  );

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage() {
  const context = React.useContext(LanguageContext);
  if (!context) throw new Error("useLanguage must be used inside LanguageProvider");
  return context;
}

/**
 * Convenience hook for components that only need the copy chooser.
 * Returns the identity function in standard mode.
 */
export function useCopy() {
  const { t, simple } = useLanguage();
  return { t, simple };
}
