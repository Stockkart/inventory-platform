/**
 * Keys the desktop shell handles itself, so the page never sees them. `Ctrl` is the platform
 * modifier (Cmd on a Mac). Shared by the main process (which acts on them) and the renderer
 * (which reports them as not capturable through the Device interface).
 */
export const SHELL_RESERVED_KEYS: readonly string[] = [
  // Reload the current screen.
  'F5',
  'Ctrl+R',
  'Ctrl+Shift+R',
  // Full screen.
  'F11',
  // Tab chords from browser habit: nothing to close or open here, so they do nothing.
  'Ctrl+W',
  'Ctrl+Shift+W',
  'Ctrl+N',
  'Ctrl+Shift+N',
  'Ctrl+T',
  'Ctrl+Shift+T',
  // Devtools for support.
  'Ctrl+Alt+Shift+I',
];
