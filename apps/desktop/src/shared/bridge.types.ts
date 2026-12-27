/**
 * The whole surface between the page (renderer) and the Electron main process. Preload exposes
 * exactly `StockkartDeviceBridge` as `window.stockkartDevice`; main handles exactly these IPC
 * channels. Anything not listed here cannot cross the boundary.
 */
import type { DevicePrinting, UpdateStatus } from '@inventory-platform/device';

export type { UpdateStatus };

export interface AppInfo {
  /** Release version from package.json, e.g. 1.4.0. */
  version: string;
  /** Commit the renderer was built from (VITE_BUILD_SHA), 'local' in dev. */
  buildSha: string;
  platform: NodeJS.Platform;
  /** False when started from `nx dev desktop`. */
  isPackaged: boolean;
}

/** A key the native menu asks the page to act on, as a synthetic keydown. */
export interface MenuKey {
  key: string;
  ctrlOrCmd?: boolean;
  alt?: boolean;
  shift?: boolean;
}

/** Renderer → main (invoke/handle). */
export const IPC = {
  appGetInfo: 'app:getInfo',
  updateCheck: 'update:check',
  updateInstall: 'update:install',
  updateOpenDownload: 'update:openDownload',
  printJob: 'print:job',
  printPrinters: 'print:printers',
  printSettings: 'print:settings',
  printSave: 'print:save',
} as const;

/** Main → renderer (send/on). */
export const IPC_EVENTS = {
  updateStatus: 'update:status',
  menuKey: 'menu:key',
} as const;

/** What the page sees as `window.stockkartDevice`. */
export interface StockkartDeviceBridge {
  getInfo(): Promise<AppInfo>;
  onUpdateStatus(callback: (status: UpdateStatus) => void): () => void;
  checkForUpdates(): void;
  installUpdate(): void;
  openUpdateDownload(): void;
  /** Windows only: the Mac build prints as a browser does. */
  printing?: DevicePrinting;
}

export const BRIDGE_KEYS: ReadonlyArray<keyof StockkartDeviceBridge> = [
  'getInfo',
  'onUpdateStatus',
  'checkForUpdates',
  'installUpdate',
  'openUpdateDownload',
];

declare global {
  interface Window {
    stockkartDevice?: StockkartDeviceBridge;
  }
}
