export type Theme = 'light' | 'dark';

export type ThemeMode = Theme | 'system';

/** Accent colour of buttons, links, selection and the sidebar tint. Values live in `tokens.css`. */
export type ThemeAccent = 'navy' | 'teal' | 'indigo' | 'rose' | 'amber';

export interface ThemeContextValue {
  /** Resolved light or dark, after applying System. */
  theme: Theme;
  mode: ThemeMode;
  accent: ThemeAccent;
  setMode: (mode: ThemeMode) => void;
  setAccent: (accent: ThemeAccent) => void;
  toggleTheme: () => void;
}
