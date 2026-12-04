import type { KeyName } from './device';

/**
 * Keys a browser keeps for itself on every platform, so a page cannot bind them: it would
 * reload, close the tab, open a new one or start the browser's own print dialog instead.
 * `Ctrl` stands for the platform modifier (Cmd on a Mac).
 */
export const BROWSER_RESERVED_KEYS: readonly KeyName[] = [
  'F5',
  'F11',
  'Ctrl+R',
  'Ctrl+Shift+R',
  'Ctrl+P',
  'Ctrl+W',
  'Ctrl+N',
  'Ctrl+T',
  'Ctrl+Shift+T',
  'Ctrl+Shift+N',
  'Ctrl+Shift+W',
  'Ctrl+Shift+C',
  'Ctrl+Shift+I',
  'Ctrl+Shift+J',
  'F12',
];

/**
 * Canonical spelling of a key name: modifiers in the order Ctrl, Alt, Shift, then the key in
 * upper case, so `shift+ctrl+t`, `Ctrl+Shift+T` and `ctrl+shift+t` compare equal.
 */
export function normalizeKeyName(key: KeyName): KeyName {
  const parts = key
    .split('+')
    .map((p) => p.trim())
    .filter(Boolean);
  if (parts.length === 0) return '';
  const mods = new Set<string>();
  let main = '';
  for (const part of parts) {
    const lower = part.toLowerCase();
    if (
      lower === 'ctrl' ||
      lower === 'control' ||
      lower === 'cmd' ||
      lower === 'meta' ||
      lower === 'mod'
    ) {
      mods.add('Ctrl');
    } else if (lower === 'alt' || lower === 'option') {
      mods.add('Alt');
    } else if (lower === 'shift') {
      mods.add('Shift');
    } else {
      main = part.length === 1 ? part.toUpperCase() : part[0].toUpperCase() + part.slice(1);
    }
  }
  const ordered = ['Ctrl', 'Alt', 'Shift'].filter((m) => mods.has(m));
  return [...ordered, main].filter(Boolean).join('+');
}

export function isReservedKey(key: KeyName, reserved: readonly KeyName[]): boolean {
  const wanted = normalizeKeyName(key);
  return reserved.some((r) => normalizeKeyName(r) === wanted);
}
