/**
 * Main-process side of the bridge: one handler per channel in `IPC`, each checking its payload,
 * and the two main → renderer events. Nothing else is registered.
 */
import { type BrowserWindow, type IpcMain, shell } from 'electron';
import type { UpdateStatus } from '@inventory-platform/device';
import { type AppInfo, IPC, IPC_EVENTS, type MenuKey } from '../shared/bridge.types';
import type { UpdaterHandle } from './updater';

export interface IpcDeps {
  ipcMain: Pick<IpcMain, 'handle' | 'on'>;
  getWindow(): BrowserWindow | null;
  info: AppInfo;
  updater: UpdaterHandle;
  downloadUrl: string;
}

export function registerIpc({
  ipcMain,
  getWindow,
  info,
  updater,
  downloadUrl,
}: IpcDeps): () => void {
  ipcMain.handle(IPC.appGetInfo, (): AppInfo => info);

  ipcMain.on(IPC.updateCheck, (_event, payload: unknown) => {
    const statusOnly =
      typeof payload === 'object' &&
      payload !== null &&
      (payload as { statusOnly?: unknown }).statusOnly === true;
    if (statusOnly) {
      sendUpdateStatus(getWindow(), updater.status);
      return;
    }
    updater.check();
  });

  ipcMain.on(IPC.updateInstall, () => updater.install());

  ipcMain.on(IPC.updateOpenDownload, () => {
    if (downloadUrl.startsWith('https://')) void shell.openExternal(downloadUrl);
  });

  return updater.onStatus((status) => sendUpdateStatus(getWindow(), status));
}

export function sendUpdateStatus(win: BrowserWindow | null, status: UpdateStatus): void {
  if (win && !win.isDestroyed()) win.webContents.send(IPC_EVENTS.updateStatus, status);
}

export function sendMenuKey(win: BrowserWindow | null, key: MenuKey): void {
  if (win && !win.isDestroyed()) win.webContents.send(IPC_EVENTS.menuKey, key);
}
