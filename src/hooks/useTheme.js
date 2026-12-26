import { useCallback, useEffect, useState } from "react";
import {
  DEFAULT_DARK,
  DEFAULT_LIGHT,
  STORAGE_KEY,
  THEME_IDS,
} from "../lib/themes";

function readStored() {
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    return THEME_IDS.includes(stored) ? stored : null;
  } catch {
    // Private mode or blocked storage — fall back to the OS preference.
    return null;
  }
}

function osDefault() {
  return window.matchMedia("(prefers-color-scheme: dark)").matches
    ? DEFAULT_DARK
    : DEFAULT_LIGHT;
}

function initialTheme() {
  return document.documentElement.dataset.theme || readStored() || osDefault();
}

/**
 * Reads the active theme from <html data-theme>, which the inline script in
 * index.html has already set before first paint. Writing a new value updates
 * the attribute and persists the choice.
 */
export function useTheme() {
  const [theme, setTheme] = useState(initialTheme);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try {
      window.localStorage.setItem(STORAGE_KEY, theme);
    } catch {
      // Persistence is best-effort; the attribute is what actually matters.
    }
  }, [theme]);

  // Follow the OS only while the user hasn't explicitly picked a theme.
  useEffect(() => {
    if (readStored()) return;

    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = () => setTheme(osDefault());
    media.addEventListener("change", onChange);
    return () => media.removeEventListener("change", onChange);
  }, []);

  // Guards against an unknown id reaching the DOM attribute.
  const selectTheme = useCallback((next) => {
    if (THEME_IDS.includes(next)) setTheme(next);
  }, []);

  return { theme, setTheme: selectTheme };
}
