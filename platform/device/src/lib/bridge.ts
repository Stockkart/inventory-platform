/**
 * What the StockKart desktop shell (apps/desktop) puts on the page as `window.stockkartDevice`,
 * before any page script runs, and only when the page is the StockKart website itself
 * (desktop-live-screens L2). The website build reads it to recognise the desktop shell (L5).
 *
 * Shell and website now ship separately (L8): an older shell may lack a function a newer website
 * knows about, and a newer shell may offer one an older website ignores. Every member is therefore
 * checked before use (`createDesktopDevice`).
 */
import type { DevicePrinting } from './printing';
import type { UpdateStatus } from './device';

export interface AppInfo {
  /** Release version of the shell from its package.json, e.g. 1.4.0. */
  version: string;
  /** Commit the shell was built from, 'local' in dev. */
  buildSha: string;
  platform: string;
  /** False when started from `nx dev desktop`. */
  isPackaged: boolean;
}

export interface StockkartDeviceBridge {
  getInfo(): Promise<AppInfo>;
  onUpdateStatus(callback: (status: UpdateStatus) => void): () => void;
  checkForUpdates(): void;
  installUpdate(): void;
  openUpdateDownload(): void;
  /** Windows only: the Mac build prints as a browser does. */
  printing?: DevicePrinting;
}

/**
 * Keys the desktop shell handles itself, so the page never sees them. `Ctrl` is the platform
 * modifier (Cmd on a Mac). The shell's main process acts on them (apps/desktop shortcuts.ts);
 * the page reports them as not capturable through the Device interface.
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

declare global {
  interface Window {
    stockkartDevice?: StockkartDeviceBridge;
  }
}
