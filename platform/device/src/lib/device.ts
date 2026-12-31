/**
 * The host the app runs in: a browser tab (web) or the StockKart desktop app (Electron).
 *
 * Screens never ask "am I in Electron?". They ask the Device what the host can do and act on
 * the answer, so the same code runs in both hosts and a new host only needs a new
 * implementation of this interface. The website build serves both hosts: `getDevice()` returns
 * the desktop implementation when the desktop shell's bridge (`window.stockkartDevice`) is on the
 * page and the web one otherwise (see `detectHostDevice`). Tests may `installDevice` their own.
 */

import type { DevicePrinting } from './printing';

export type DeviceHost = 'web' | 'desktop';

/**
 * A key or chord as the app names it: `F5`, `Ctrl+R`, `Ctrl+Shift+T`. `Ctrl` is the platform
 * modifier (Cmd on a Mac), matching `getDashboardModLabel` in platform/shell.
 */
export type KeyName = string;

/** Where the desktop app stands with self-updates. Web hosts never report any of these. */
export type UpdateStatus =
  | { state: 'idle' }
  | { state: 'checking' }
  | { state: 'available'; version: string }
  | { state: 'downloading'; version: string; percent: number }
  /** Downloaded; installs when the app restarts. */
  | { state: 'ready'; version: string }
  /** A newer version exists but cannot install itself (unsigned Mac build); the user downloads it. */
  | { state: 'download-link'; version: string; url: string }
  | { state: 'error'; message: string };

export interface DeviceUpdates {
  /** Subscribe to status changes; the callback fires at once with the current status. */
  onStatus(callback: (status: UpdateStatus) => void): () => void;
  /** Ask the host to look for a newer version now. */
  check(): void;
  /** Quit and install a downloaded update (`ready`). */
  install(): void;
  /** Open the download page of a newer version (`download-link`). */
  openDownload(): void;
}

export interface Device {
  readonly host: DeviceHost;
  /** App version shown to users: the desktop release (`1.4.0`) or, on the web, the build sha. */
  readonly version: string;
  /**
   * Whether the host hands this key to the app. A browser keeps F5, F11, Ctrl+W and friends for
   * itself; the desktop app owns the keyboard except for the few keys the shell itself binds.
   */
  canCapture(key: KeyName): boolean;
  /** Google / Facebook sign-in buttons work here. Embedded windows are refused by Google. */
  readonly externalSignIn: boolean;
  /** Present only on hosts that update themselves. */
  readonly updates?: DeviceUpdates;
  /** Present only on hosts that print without a dialog. */
  readonly printing?: DevicePrinting;
}

let installed: Device | null = null;
let fallback: () => Device = () => {
  throw new Error('No Device installed and no web fallback registered');
};

/**
 * Called once by the host detection (`detectHostDevice`, lib/desktop.ts) so `getDevice()` works
 * without any app code: the desktop shell's bridge when the page has it, a browser otherwise.
 */
export function registerWebFallback(create: () => Device): void {
  fallback = create;
}

/** Install the host's Device before the first render. A second install replaces the first. */
export function installDevice(device: Device): void {
  installed = device;
}

export function getDevice(): Device {
  if (!installed) {
    installed = fallback();
  }
  return installed;
}

/** Test helper: forget the installed device so the next `getDevice()` detects the host again. */
export function resetDeviceForTests(): void {
  installed = null;
}
