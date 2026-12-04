/**
 * The one application window: a sandboxed renderer with the preload bridge, remembered size and
 * position, and every navigation away from the app refused (https links open in the default
 * browser instead).
 */
import { BrowserWindow, screen, shell } from 'electron';
import {
  boundsOnSomeDisplay,
  DEFAULT_SIZE,
  externalTarget,
  isAllowedNavigation,
  MIN_SIZE,
  readWindowState,
  windowStateFile,
  writeWindowState,
} from './windowState';

export interface CreateWindowOptions {
  preloadPath: string;
  iconPath?: string;
  userDataDir: string;
  /** Vite dev server URL from `nx dev desktop`; undefined in a packaged app. */
  devUrl?: string;
}

export function createMainWindow({
  preloadPath,
  iconPath,
  userDataDir,
  devUrl,
}: CreateWindowOptions): BrowserWindow {
  const stateFile = windowStateFile(userDataDir);
  const saved = readWindowState(stateFile);
  const displays = screen.getAllDisplays().map((d) => d.workArea);
  const bounds =
    saved.bounds && boundsOnSomeDisplay(saved.bounds, displays) ? saved.bounds : undefined;

  const win = new BrowserWindow({
    title: 'StockKart',
    icon: iconPath,
    width: bounds?.width ?? DEFAULT_SIZE.width,
    height: bounds?.height ?? DEFAULT_SIZE.height,
    x: bounds?.x,
    y: bounds?.y,
    minWidth: MIN_SIZE.width,
    minHeight: MIN_SIZE.height,
    show: false,
    // Windows and Linux draw the app menu as a strip under the title bar, which looks dated and
    // takes a row from the counter. Hidden there; Alt shows it (About, Check for Updates, the
    // shortcut list). On a Mac the menu lives in the system menu bar anyway.
    autoHideMenuBar: process.platform !== 'darwin',
    backgroundColor: '#111113',
    webPreferences: {
      preload: preloadPath,
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
      webviewTag: false,
      spellcheck: false,
      devTools: true,
    },
  });
  if (saved.maximized) win.maximize();

  // Links that leave the app open in the default browser; everything else is refused.
  win.webContents.setWindowOpenHandler(({ url }) => {
    const target = externalTarget(url);
    if (target) void shell.openExternal(target);
    return { action: 'deny' };
  });
  win.webContents.on('will-navigate', (event, url) => {
    if (isAllowedNavigation(url, devUrl)) return;
    event.preventDefault();
    const target = externalTarget(url);
    if (target) void shell.openExternal(target);
  });

  const persist = () => {
    if (win.isDestroyed()) return;
    writeWindowState(stateFile, {
      bounds:
        win.isMaximized() || win.isFullScreen()
          ? saved.bounds ?? win.getNormalBounds()
          : win.getBounds(),
      maximized: win.isMaximized(),
    });
  };
  win.on('close', persist);
  win.once('ready-to-show', () => win.show());
  // The page sets no title of its own that should replace the app name.
  win.on('page-title-updated', (event) => event.preventDefault());

  return win;
}
