import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { DEFAULT_ACCENT } from './accents';
import {
  DARK_QUERY,
  THEME_ACCENT_KEY,
  THEME_MODE_KEY,
  applyTheme,
  readThemePrefs,
  resolveTheme,
  systemPrefersDark,
  writeThemePrefs,
} from './themeStorage';
import type { Theme, ThemeAccent, ThemeContextValue, ThemeMode } from './types';
import './tokens.css';

const ThemeContext = createContext<ThemeContextValue | undefined>(undefined);

export interface ThemeProviderProps {
  children: ReactNode;
  /**
   * An explicit `light` or `dark` (e.g. Storybook) wins over the stored choice and is not saved.
   * `system` (the default) means "use the stored choice".
   */
  defaultMode?: ThemeMode;
  /** Explicit accent for Storybook; not saved. */
  defaultAccent?: ThemeAccent;
}

export function ThemeProvider({
  children,
  defaultMode = 'system',
  defaultAccent,
}: ThemeProviderProps) {
  const fixed = defaultMode !== 'system' || defaultAccent !== undefined;
  // Start from what the server can know, so hydration matches; the saved choice is loaded
  // before the first paint below. The pre-paint script has already themed the page.
  const [mode, setModeState] = useState<ThemeMode>(defaultMode);
  const [accent, setAccentState] = useState<ThemeAccent>(defaultAccent ?? DEFAULT_ACCENT);
  const [prefersDark, setPrefersDark] = useState(false);
  const [ready, setReady] = useState(false);
  const theme: Theme = resolveTheme(mode, prefersDark);

  useLayoutEffect(() => {
    setPrefersDark(systemPrefersDark());
    if (!fixed) {
      const prefs = readThemePrefs();
      setModeState(prefs.mode);
      setAccentState(prefs.accent);
    }
    setReady(true);
  }, [fixed]);

  useEffect(() => {
    if (ready) applyTheme(theme, accent);
  }, [ready, theme, accent]);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const media = window.matchMedia(DARK_QUERY);
    const onChange = () => setPrefersDark(media.matches);
    media.addEventListener('change', onChange);
    return () => media.removeEventListener('change', onChange);
  }, []);

  // Another tab changed the choice: follow it.
  useEffect(() => {
    if (fixed || typeof window === 'undefined') return;
    const onStorage = (event: StorageEvent) => {
      if (event.key !== THEME_MODE_KEY && event.key !== THEME_ACCENT_KEY && event.key !== null) {
        return;
      }
      const prefs = readThemePrefs();
      setModeState(prefs.mode);
      setAccentState(prefs.accent);
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [fixed]);

  const setMode = useCallback(
    (next: ThemeMode) => {
      setModeState(next);
      if (!fixed) writeThemePrefs({ mode: next, accent });
    },
    [fixed, accent],
  );

  const setAccent = useCallback(
    (next: ThemeAccent) => {
      setAccentState(next);
      if (!fixed) writeThemePrefs({ mode, accent: next });
    },
    [fixed, mode],
  );

  const toggleTheme = useCallback(() => {
    setMode(theme === 'light' ? 'dark' : 'light');
  }, [setMode, theme]);

  const value = useMemo(
    () => ({ theme, mode, accent, setMode, setAccent, toggleTheme }),
    [theme, mode, accent, setMode, setAccent, toggleTheme],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useTheme must be used within ThemeProvider');
  }
  return context;
}
