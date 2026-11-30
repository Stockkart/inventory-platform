import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { DEFAULT_ACCENT } from './accents';
import {
  DARK_QUERY,
  DEFAULT_MODE,
  applyTheme,
  isThemeStorageKey,
  readThemePrefs,
  resolveTheme,
  setActiveThemeScope,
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
  /**
   * Who is signed in where (`themeScope(userId, shopId)`): each user + shop keeps its own choice.
   * Null or omitted: signed out, the device-wide choice is used.
   */
  scope?: string | null;
}

export function ThemeProvider({
  children,
  defaultMode = 'system',
  defaultAccent,
  scope = null,
}: ThemeProviderProps) {
  const fixed = defaultMode !== 'system' || defaultAccent !== undefined;
  // Start from what the server can know, so hydration matches; the saved choice is loaded
  // before the first paint below. The pre-paint script has already themed the page.
  const [mode, setModeState] = useState<ThemeMode>(fixed ? defaultMode : DEFAULT_MODE);
  const [accent, setAccentState] = useState<ThemeAccent>(defaultAccent ?? DEFAULT_ACCENT);
  const [prefersDark, setPrefersDark] = useState(false);
  const [ready, setReady] = useState(false);
  const theme: Theme = resolveTheme(mode, prefersDark);
  // The latest choice, so a mode pick and an accent pick in the same tick both get saved.
  const prefsRef = useRef({ mode, accent });
  prefsRef.current = { mode, accent };

  // On load, sign-in, sign-out and shop switch: load that user + shop's choice.
  useLayoutEffect(() => {
    setPrefersDark(systemPrefersDark());
    if (!fixed) {
      setActiveThemeScope(scope);
      const prefs = readThemePrefs(scope);
      setModeState(prefs.mode);
      setAccentState(prefs.accent);
    }
    setReady(true);
  }, [fixed, scope]);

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
      if (!isThemeStorageKey(event.key, scope)) return;
      const prefs = readThemePrefs(scope);
      setModeState(prefs.mode);
      setAccentState(prefs.accent);
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [fixed, scope]);

  const setMode = useCallback(
    (next: ThemeMode) => {
      prefsRef.current = { ...prefsRef.current, mode: next };
      setModeState(next);
      if (!fixed) writeThemePrefs(prefsRef.current, scope);
    },
    [fixed, scope],
  );

  const setAccent = useCallback(
    (next: ThemeAccent) => {
      prefsRef.current = { ...prefsRef.current, accent: next };
      setAccentState(next);
      if (!fixed) writeThemePrefs(prefsRef.current, scope);
    },
    [fixed, scope],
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
