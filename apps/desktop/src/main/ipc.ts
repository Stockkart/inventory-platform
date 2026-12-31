/**
 * Main-process side of the bridge: one handler per channel in `IPC`, each checking its payload,
 * and the two main → renderer events. Nothing else is registered.
 *
 * Every handler sits behind `guardIpc`: a message is acted on only when it comes from the top
 * frame of the trusted website (desktop-live-screens L2), whatever the preload did.
 */
import type { BrowserWindow, IpcMain, IpcMainEvent, IpcMainInvokeEvent } from 'electron';
import type { UpdateStatus } from '@inventory-platform/device';
import { type AppInfo, IPC, IPC_EVENTS, type MenuKey } from '../shared/bridge.types';
import { isTrustedSender, isTrustedUrl, type SenderFrameLike } from './trust';
import type { UpdaterHandle } from './updater';

export type IpcRegistrar = Pick<IpcMain, 'handle' | 'on'>;

/** What the guard reads of an IPC event. */
interface SenderEventLike {
  senderFrame: SenderFrameLike | null;
}

export const REFUSED_SENDER = 'Refused: only the StockKart website can use the desktop app';

/**
 * `ipcMain` as the handlers see it, except that a message from any other sender never reaches
 * them: an invoke is answered with an error, a one-way message is dropped.
 */
export function guardIpc(
  ipcMain: IpcRegistrar,
  trustedOrigin: string,
  onRefused: (channel: string) => void = () => undefined,
): IpcRegistrar {
  const allowed = (event: SenderEventLike) => isTrustedSender(event.senderFrame, trustedOrigin);
  return {
    handle(channel, listener) {
      ipcMain.handle(channel, (event: IpcMainInvokeEvent, ...args: unknown[]) => {
        if (!allowed(event)) {
          onRefused(channel);
          throw new Error(REFUSED_SENDER);
        }
        return listener(event, ...args);
      });
    },
    on(channel, listener) {
      ipcMain.on(channel, (event: IpcMainEvent, ...args: unknown[]) => {
        if (!allowed(event)) {
          onRefused(channel);
          return;
        }
        listener(event, ...args);
      });
      return ipcMain as IpcMain;
    },
  };
}

export interface IpcDeps {
  /** Already guarded (`guardIpc`). */
  ipcMain: IpcRegistrar;
  getWindow(): BrowserWindow | null;
  info: AppInfo;
  updater: UpdaterHandle;
  downloadUrl: string;
  trustedOrigin: string;
  openExternal(url: string): void;
}

export function registerIpc({
  ipcMain,
  getWindow,
  info,
  updater,
  downloadUrl,
  trustedOrigin,
  openExternal,
}: IpcDeps): () => void {
  ipcMain.handle(IPC.appGetInfo, (): AppInfo => info);

  ipcMain.on(IPC.updateCheck, (_event, payload: unknown) => {
    const statusOnly =
      typeof payload === 'object' &&
      payload !== null &&
      (payload as { statusOnly?: unknown }).statusOnly === true;
    if (statusOnly) {
      sendUpdateStatus(getWindow(), updater.status, trustedOrigin);
      return;
    }
    updater.check();
  });

  ipcMain.on(IPC.updateInstall, () => updater.install());

  ipcMain.on(IPC.updateOpenDownload, () => {
    if (downloadUrl.startsWith('https://')) openExternal(downloadUrl);
  });

  return updater.onStatus((status) => sendUpdateStatus(getWindow(), status, trustedOrigin));
}

/** Main → page messages go only to the trusted website, never to the offline page or another site. */
function showsTrustedPage(win: BrowserWindow | null, trustedOrigin: string): win is BrowserWindow {
  return !!win && !win.isDestroyed() && isTrustedUrl(win.webContents.getURL(), trustedOrigin);
}

export function sendUpdateStatus(
  win: BrowserWindow | null,
  status: UpdateStatus,
  trustedOrigin: string,
): void {
  if (showsTrustedPage(win, trustedOrigin)) win.webContents.send(IPC_EVENTS.updateStatus, status);
}

export function sendMenuKey(win: BrowserWindow | null, key: MenuKey, trustedOrigin: string): void {
  if (showsTrustedPage(win, trustedOrigin)) win.webContents.send(IPC_EVENTS.menuKey, key);
}
