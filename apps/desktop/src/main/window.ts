/**
 * The one application window: a sandboxed renderer showing the StockKart website with the preload
 * bridge, and remembered size and position. Navigation, new windows and permissions are ruled for
 * every web contents in harden.ts.
 */
import { BrowserWindow, screen } from 'electron';
import {
  boundsOnSomeDisplay,
  DEFAULT_SIZE,
  MIN_SIZE,
  readWindowState,
  windowStateFile,
  writeWindowState,
} from './windowState';

export interface CreateWindowOptions {
  preloadPath: string;
  iconPath?: string;
  userDataDir: string;
}

export function createMainWindow({
  preloadPath,
  iconPath,
  userDataDir,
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
    // Remote content (desktop-live-screens L3, Electron security checklist): no Node in the page
    // or its subframes and workers, isolated preload world, OS sandbox, same-origin policy on,
    // no mixed content, no experimental or extra Blink features, no <webview>.
    webPreferences: {
      preload: preloadPath,
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
      nodeIntegrationInSubFrames: false,
      nodeIntegrationInWorker: false,
      webSecurity: true,
      allowRunningInsecureContent: false,
      experimentalFeatures: false,
      webviewTag: false,
      spellcheck: false,
      devTools: true,
    },
  });
  if (saved.maximized) win.maximize();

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
