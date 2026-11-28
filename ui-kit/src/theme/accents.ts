import type { ThemeAccent, ThemeMode } from './types';

export interface ThemeAccentOption {
  id: ThemeAccent;
  label: string;
}

/**
 * Every accent a user can pick. To add one: add it here and to `ThemeAccent`, then add a
 * `[data-accent='<id>']` block and a `[data-theme='dark'][data-accent='<id>']` block in
 * `tokens.css`. The contrast test checks the new pair automatically.
 */
export const THEME_ACCENTS: readonly ThemeAccentOption[] = [
  { id: 'navy', label: 'Navy' },
  { id: 'teal', label: 'Teal' },
  { id: 'indigo', label: 'Indigo' },
  { id: 'rose', label: 'Rose' },
  { id: 'amber', label: 'Amber' },
];

export const DEFAULT_ACCENT: ThemeAccent = 'navy';

export const THEME_MODES: readonly { id: ThemeMode; label: string }[] = [
  { id: 'light', label: 'Light' },
  { id: 'dark', label: 'Dark' },
  { id: 'system', label: 'System' },
];

export function isThemeAccent(value: unknown): value is ThemeAccent {
  return THEME_ACCENTS.some((accent) => accent.id === value);
}

export function isThemeMode(value: unknown): value is ThemeMode {
  return value === 'light' || value === 'dark' || value === 'system';
}

export function accentLabel(accent: ThemeAccent): string {
  return THEME_ACCENTS.find((option) => option.id === accent)?.label ?? accent;
}

export function modeLabel(mode: ThemeMode): string {
  return THEME_MODES.find((option) => option.id === mode)?.label ?? mode;
}
