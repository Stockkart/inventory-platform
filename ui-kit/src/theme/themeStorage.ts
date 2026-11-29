import { DEFAULT_ACCENT, isThemeAccent, isThemeMode } from './accents';
import type { Theme, ThemeAccent, ThemeMode } from './types';

/**
 * localStorage keys. `prePaintScript` reads the same keys before React loads.
 *
 * A signed-in user's choice is kept per user + shop under `sk-theme:<userId>:<shopId>` (JSON
 * `{mode, accent}`), and `sk-theme-scope` says which user + shop is signed in on this browser, so
 * the pre-paint script can pick the right one. Signed-out pages (home, login) use the device keys.
 */
export const THEME_MODE_KEY = 'sk-theme-mode';
export const THEME_ACCENT_KEY = 'sk-theme-accent';
export const THEME_SCOPE_KEY = 'sk-theme-scope';
export const THEME_SCOPED_PREFIX = 'sk-theme:';
/** Written by the old toggle. Ignored, so everyone starts on the new default; removed on write. */
export const LEGACY_THEME_KEY = 'theme';

/** Until someone picks otherwise: dark mode, Navy accent. */
export const DEFAULT_MODE: ThemeMode = 'dark';

export const DARK_QUERY = '(prefers-color-scheme: dark)';

export interface ThemePrefs {
  mode: ThemeMode;
  accent: ThemeAccent;
}

const DEFAULT_PREFS: ThemePrefs = { mode: DEFAULT_MODE, accent: DEFAULT_ACCENT };

type StorageLike = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

function storage(): StorageLike | null {
  try {
    return typeof window === 'undefined' ? null : window.localStorage;
  } catch {
    return null;
  }
}

/** `<userId>:<shopId>` for a signed-in user in a shop; null otherwise (device-wide choice). */
export function themeScope(userId?: string | null, shopId?: string | null): string | null {
  return userId && shopId ? `${userId}:${shopId}` : null;
}

export function scopedThemeKey(scope: string): string {
  return THEME_SCOPED_PREFIX + scope;
}

/** Parses stored strings into valid prefs; anything unknown falls back to Dark / Navy. */
export function parseThemePrefs(mode: unknown, accent: unknown): ThemePrefs {
  return {
    mode: isThemeMode(mode) ? mode : DEFAULT_MODE,
    accent: isThemeAccent(accent) ? accent : DEFAULT_ACCENT,
  };
}

function parseScoped(raw: string | null): ThemePrefs {
  if (!raw) return DEFAULT_PREFS;
  try {
    const value = JSON.parse(raw) as { mode?: unknown; accent?: unknown } | null;
    return parseThemePrefs(value?.mode, value?.accent);
  } catch {
    return DEFAULT_PREFS;
  }
}

/** The choice for `scope` (a user + shop), or the device-wide one when `scope` is null. */
export function readThemePrefs(scope: string | null = null): ThemePrefs {
  const store = storage();
  if (!store) return DEFAULT_PREFS;
  if (scope) return parseScoped(store.getItem(scopedThemeKey(scope)));
  return parseThemePrefs(store.getItem(THEME_MODE_KEY), store.getItem(THEME_ACCENT_KEY));
}

export function writeThemePrefs(prefs: ThemePrefs, scope: string | null = null): void {
  const store = storage();
  if (!store) return;
  try {
    if (scope) {
      store.setItem(scopedThemeKey(scope), JSON.stringify(prefs));
    } else {
      store.setItem(THEME_MODE_KEY, prefs.mode);
      store.setItem(THEME_ACCENT_KEY, prefs.accent);
    }
    store.removeItem(LEGACY_THEME_KEY);
  } catch {
    // Storage full or blocked: the choice still applies for this page view.
  }
}

/** Records which user + shop is signed in, for the pre-paint script; null when signed out. */
export function setActiveThemeScope(scope: string | null): void {
  const store = storage();
  if (!store) return;
  try {
    if (scope) store.setItem(THEME_SCOPE_KEY, scope);
    else store.removeItem(THEME_SCOPE_KEY);
  } catch {
    // Blocked storage: the next load starts from the default, then the provider corrects it.
  }
}

/** True when a `storage` event from another tab may have changed the choice for `scope`. */
export function isThemeStorageKey(key: string | null, scope: string | null): boolean {
  if (key === null) return true;
  return scope ? key === scopedThemeKey(scope) : key === THEME_MODE_KEY || key === THEME_ACCENT_KEY;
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
