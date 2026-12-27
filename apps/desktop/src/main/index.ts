/**
 * Entry of the main process. Lifecycle only: single instance, protocol, window, menu,
 * shortcuts, updater, IPC. No business logic lives here or anywhere in apps/desktop.
 */
import * as path from 'node:path';
import { app, BrowserWindow, dialog, ipcMain, Menu, net, protocol } from 'electron';
import { autoUpdater } from 'electron-updater';
import { APP_ORIGIN, registerAppProtocol, registerAppSchemePrivileges } from './protocol';
import { createMainWindow } from './window';
import { installShortcuts } from './shortcuts';
import { buildMenuTemplate } from './menu';
import { startUpdater, type UpdaterHandle } from './updater';
import { registerIpc, sendMenuKey } from './ipc';
import type { AppInfo } from '../shared/bridge.types';
import { runSmoke } from './smoke';
import { registerPrinting } from './print';

declare const __BUILD_SHA__: string;
declare const __RELEASES_URL__: string;
/** Flip to true once Mac builds are signed and notarised; electron-updater can then install them. */
declare const __MAC_UPDATES_INSTALLABLE__: boolean;

// `nx dev desktop` sets this to the Vite dev server; a packaged app never has it.
const DEV_URL = app.isPackaged ? undefined : process.env.STOCKKART_DEV_URL;
// CI smoke check (src/main/smoke.ts): directory to write the report to; never set when packaged.
const SMOKE_OUT = app.isPackaged ? undefined : process.env.STOCKKART_SMOKE;

const info: AppInfo = {
  version: app.getVersion(),
  buildSha: __BUILD_SHA__,
  platform: process.platform,
  isPackaged: app.isPackaged,
};

let mainWindow: BrowserWindow | null = null;
let updater: UpdaterHandle | null = null;

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  registerAppSchemePrivileges(protocol);
  app.setAppUserModelId('co.in.stockkart.desktop');

  app.on('second-instance', () => {
    if (!mainWindow) return;
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.focus();
  });

  app.whenReady().then(() => {
    const rendererRoot = path.join(app.getAppPath(), 'build', 'client');
    registerAppProtocol(protocol, net, rendererRoot);

    updater = startUpdater(autoUpdater, {
      canInstall: process.platform !== 'darwin' || __MAC_UPDATES_INSTALLABLE__,
      downloadUrl: __RELEASES_URL__,
    });

    registerIpc({
      ipcMain,
      getWindow: () => mainWindow,
      info,
      updater,
      downloadUrl: __RELEASES_URL__,
    });

    // Updates install on quit, so quitting waits for a job that is being sent.
    const printing = registerPrinting(ipcMain);
    app.on('before-quit', (event) => {
      if (!printing.busy()) return;
      event.preventDefault();
      void printing.idle().then(() => app.quit());
    });

    const openWindow = () => {
      mainWindow = createMainWindow({
        preloadPath: path.join(__dirname, '..', 'preload', 'index.cjs'),
        iconPath:
          process.platform === 'linux'
            ? path.join(app.getAppPath(), 'resources', 'icon.png')
            : undefined,
        userDataDir: app.getPath('userData'),
        devUrl: DEV_URL,
      });
      installShortcuts(mainWindow);
      mainWindow.on('closed', () => {
        mainWindow = null;
      });
      if (SMOKE_OUT) {
        const win = mainWindow;
        win.webContents.once('did-finish-load', () => {
          runSmoke(win, SMOKE_OUT)
            .then((report) => {
              process.stdout.write(JSON.stringify(report) + '\n');
              app.exit(0);
            })
            .catch((error: unknown) => {
              process.stderr.write(`smoke failed: ${String(error)}\n`);
              app.exit(1);
            });
        });
      }
      const startPath = SMOKE_OUT ? process.env.STOCKKART_SMOKE_PATH ?? '/' : '/';
      void mainWindow.loadURL(DEV_URL ?? `${APP_ORIGIN}${startPath}`);
    };

    Menu.setApplicationMenu(
      Menu.buildFromTemplate(
        buildMenuTemplate({
          sendKey: (key) => sendMenuKey(mainWindow, key),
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
              }https://stockkart.co.in`,
            }),
        }),
      ),
    );

    openWindow();
    if (app.isPackaged) updater.check();

    app.on('activate', () => {
      // Mac: clicking the dock icon with no window open reopens one.
      if (BrowserWindow.getAllWindows().length === 0) openWindow();
    });
  });

  // The hidden print window counts as a window, so closing the app window quits by itself.
  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit();
  });

  app.on('before-quit', () => updater?.stop());
}
