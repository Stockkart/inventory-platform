/**
 * Entry of the main process. Lifecycle only: single instance, hardening, window, menu, shortcuts,
 * updater, IPC, the offline page. No business logic lives here or anywhere in apps/desktop.
 *
 * The window shows the live StockKart website (desktop-live-screens L1): its address is fixed when
 * the shell is built (`__WEB_ORIGIN__`, scripts/build-main.mjs), never read from the user, a file
 * or the network.
 */
import * as path from 'node:path';
import { app, BrowserWindow, dialog, ipcMain, Menu, net, session, shell } from 'electron';
import { autoUpdater } from 'electron-updater';
import { createMainWindow } from './window';
import { installShortcuts } from './shortcuts';
import { buildMenuTemplate } from './menu';
import { startUpdater, type UpdaterHandle } from './updater';
import { guardIpc, registerIpc, sendMenuKey } from './ipc';
import type { AppInfo } from '../shared/bridge.types';
import { startSmoke } from './smoke';
import { registerPrinting } from './print';
import { hardenApp } from './harden';
import { parseTrustedOrigin, START_PATH, isTrustedUrl } from './trust';
import {
  createOfflineRetry,
  isSiteDownStatus,
  isUnreachableError,
  offlinePageUrl,
} from './offline';

declare const __BUILD_SHA__: string;
declare const __RELEASES_URL__: string;
/** Flip to true once Mac builds are signed and notarised; electron-updater can then install them. */
declare const __MAC_UPDATES_INSTALLABLE__: boolean;
/** The website this shell shows and trusts; https://stockkart.co.in in every release build. */
declare const __WEB_ORIGIN__: string;
/** True only in test shells built with DESKTOP_SMOKE=1 (never with the production origin). */
declare const __SMOKE_BUILD__: boolean;

const TRUSTED_ORIGIN = parseTrustedOrigin(__WEB_ORIGIN__);

const info: AppInfo = {
  version: app.getVersion(),
  buildSha: __BUILD_SHA__,
  platform: process.platform,
  isPackaged: app.isPackaged,
};

let mainWindow: BrowserWindow | null = null;
let updater: UpdaterHandle | null = null;

// CI/local smoke check (src/main/smoke.ts), STOCKKART_SMOKE=<report dir>. `__SMOKE_BUILD__` is a
// build constant, so in a release build this is `false` and esbuild leaves the smoke code out.
const smoke =
  __SMOKE_BUILD__ && process.env.STOCKKART_SMOKE
    ? startSmoke(process.env.STOCKKART_SMOKE, TRUSTED_ORIGIN)
    : null;
const openExternal = (url: string) => {
  if (smoke) smoke.recordExternal(url);
  else void shell.openExternal(url);
};

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.setAppUserModelId('co.in.stockkart.desktop');

  app.on('second-instance', () => {
    if (!mainWindow) return;
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.focus();
  });

  app.whenReady().then(() => {
    hardenApp(app, session.defaultSession, { trustedOrigin: TRUSTED_ORIGIN, openExternal });

    updater = startUpdater(autoUpdater, {
      canInstall: process.platform !== 'darwin' || __MAC_UPDATES_INSTALLABLE__,
      downloadUrl: __RELEASES_URL__,
    });

    const guardedIpc = guardIpc(ipcMain, TRUSTED_ORIGIN, (channel) =>
      process.stderr.write(`ipc: refused ${channel} from a page that is not ${TRUSTED_ORIGIN}\n`),
    );
    registerIpc({
      ipcMain: guardedIpc,
      getWindow: () => mainWindow,
      info,
      updater,
      downloadUrl: __RELEASES_URL__,
      trustedOrigin: TRUSTED_ORIGIN,
      openExternal,
    });

    // Updates install on quit, so quitting waits for a job that is being sent.
    const printing = registerPrinting(guardedIpc);
    app.on('before-quit', (event) => {
      if (!printing.busy()) return;
      event.preventDefault();
      void printing.idle().then(() => app.quit());
    });

    const openWindow = () => {
      const win = createMainWindow({
        preloadPath: path.join(__dirname, '..', 'preload', 'index.cjs'),
        iconPath:
          process.platform === 'linux'
            ? path.join(app.getAppPath(), 'resources', 'icon.png')
            : undefined,
        userDataDir: app.getPath('userData'),
      });
      mainWindow = win;
      installShortcuts(win);

      const load = (url: string) => {
        if (!win.isDestroyed()) win.loadURL(url).catch(() => undefined);
      };
      // L4: no internet or the website down → the offline page, retried every few seconds.
      const offline = createOfflineRetry({
        probe: async (url) => {
          try {
            const res = await net.fetch(url, { method: 'HEAD', cache: 'no-store' });
            return !isSiteDownStatus(res.status);
          } catch {
            return false;
          }
        },
        load,
        showOffline: (url) => load(offlinePageUrl(url)),
        setTimeout: (fn, ms) => setTimeout(fn, ms),
        clearTimeout: (handle) => clearTimeout(handle as ReturnType<typeof setTimeout>),
      });
      win.webContents.on(
        'did-fail-load',
        (_event, errorCode, _description, validatedURL, isMainFrame) => {
          if (!isMainFrame || !isUnreachableError(errorCode)) return;
          if (!isTrustedUrl(validatedURL, TRUSTED_ORIGIN)) return;
          setImmediate(() => offline.failed(validatedURL));
        },
      );
      win.webContents.on('did-navigate', (_event, url, httpResponseCode) => {
        if (!isTrustedUrl(url, TRUSTED_ORIGIN)) return;
        if (isSiteDownStatus(httpResponseCode)) {
          setImmediate(() => offline.failed(url));
        } else {
          offline.loaded();
        }
      });
      win.on('closed', () => {
        offline.stop();
        if (process.platform === 'win32') printing.close();
        if (mainWindow === win) mainWindow = null;
      });

      smoke?.attach(win);
      const startPath = smoke ? process.env.STOCKKART_SMOKE_PATH ?? START_PATH : START_PATH;
      load(`${TRUSTED_ORIGIN}${startPath}`);
    };

    Menu.setApplicationMenu(
      Menu.buildFromTemplate(
        buildMenuTemplate({
          sendKey: (key) => sendMenuKey(mainWindow, key, TRUSTED_ORIGIN),
          reload: () => mainWindow?.webContents.reload(),
          toggleFullscreen: () => mainWindow?.setFullScreen(!mainWindow.isFullScreen()),
          checkForUpdates: () => updater?.check(),
          about: () =>
            void dialog.showMessageBox({
              type: 'info',
              title: 'About StockKart',
              message: `StockKart ${info.version}`,
              detail: `Build ${info.buildSha.slice(0, 12)}\n${
                app.isPackaged ? '' : 'Development build\n'
              }${TRUSTED_ORIGIN}`,
            }),
        }),
      ),
    );

    openWindow();
    if (app.isPackaged && !smoke) updater.check();

    app.on('activate', () => {
      // Mac: clicking the dock icon with no window open reopens one.
      if (BrowserWindow.getAllWindows().length === 0) openWindow();
    });
  });

  // A window that is printing still counts, so the app quits after that job.
  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit();
  });

  app.on('before-quit', () => updater?.stop());
}
