import { DEFAULT_ACCENT, isThemeAccent, isThemeMode } from './accents';
import type { Theme, ThemeAccent, ThemeMode } from './types';

/** localStorage keys. `prePaintScript` reads the same keys before React loads. */
export const THEME_MODE_KEY = 'sk-theme-mode';
export const THEME_ACCENT_KEY = 'sk-theme-accent';
/** Written by the old provider (resolved light/dark). Read once so an old choice survives. */
export const LEGACY_THEME_KEY = 'theme';

export const DARK_QUERY = '(prefers-color-scheme: dark)';

export interface ThemePrefs {
  mode: ThemeMode;
  accent: ThemeAccent;
}

type StorageLike = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

function storage(): StorageLike | null {
  try {
    return typeof window === 'undefined' ? null : window.localStorage;
  } catch {
    return null;
  }
}

/** Parses stored strings into valid prefs; anything unknown falls back to System / Navy. */
export function parseThemePrefs(
  mode: string | null,
  accent: string | null,
  legacy: string | null,
): ThemePrefs {
  let parsedMode: ThemeMode = 'system';
  if (isThemeMode(mode)) {
    parsedMode = mode;
  } else if (legacy === 'light' || legacy === 'dark') {
    parsedMode = legacy;
  }
  return { mode: parsedMode, accent: isThemeAccent(accent) ? accent : DEFAULT_ACCENT };
}

export function readThemePrefs(): ThemePrefs {
  const store = storage();
  if (!store) {
    return { mode: 'system', accent: DEFAULT_ACCENT };
  }
  return parseThemePrefs(
    store.getItem(THEME_MODE_KEY),
    store.getItem(THEME_ACCENT_KEY),
    store.getItem(LEGACY_THEME_KEY),
  );
}

export function writeThemePrefs(prefs: ThemePrefs): void {
  const store = storage();
  if (!store) return;
  try {
    store.setItem(THEME_MODE_KEY, prefs.mode);
    store.setItem(THEME_ACCENT_KEY, prefs.accent);
    store.removeItem(LEGACY_THEME_KEY);
  } catch {
    // Storage full or blocked: the choice still applies for this page view.
  }
}

export function systemPrefersDark(): boolean {
  return typeof window !== 'undefined' && typeof window.matchMedia === 'function'
    ? window.matchMedia(DARK_QUERY).matches
    : false;
}

export function resolveTheme(mode: ThemeMode, prefersDark = systemPrefersDark()): Theme {
  if (mode === 'system') {
    return prefersDark ? 'dark' : 'light';
  }
  return mode;
}

/** The one place that writes the theme onto the page. */
export function applyTheme(theme: Theme, accent: ThemeAccent): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.setAttribute('data-theme', theme);
  root.setAttribute('data-accent', accent);
  root.style.colorScheme = theme;
}
