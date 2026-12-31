/**
 * The whole surface between the page and the Electron main process. Preload exposes exactly
 * `StockkartDeviceBridge` as `window.stockkartDevice`, and only to the trusted website; main
 * handles exactly these IPC channels, and only from that website. Anything not listed here cannot
 * cross the boundary.
 *
 * The page-side types live in platform/device, because the website build reads the bridge to
 * recognise the desktop shell (desktop-live-screens L5).
 */
import type { AppInfo, StockkartDeviceBridge, UpdateStatus } from '@inventory-platform/device';

export type { AppInfo, StockkartDeviceBridge, UpdateStatus };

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

export const BRIDGE_KEYS: ReadonlyArray<keyof StockkartDeviceBridge> = [
  'getInfo',
  'onUpdateStatus',
  'checkForUpdates',
  'installUpdate',
  'openUpdateDownload',
];
