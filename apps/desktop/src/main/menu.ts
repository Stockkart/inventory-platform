/**
 * Native menu bar. Items that act in the page carry the same key as the in-app shortcut, read
 * from the shared DASHBOARD_HOTKEY table so the menu, the in-app help and the handler can never
 * disagree. Those accelerators are display only (`registerAccelerator: false`): the key itself
 * still travels to the page as a normal keypress, and a click on the menu item replays that
 * keypress through the preload (`menu:key`), so there is exactly one handler per action.
 */
import type { MenuItemConstructorOptions } from 'electron';
import { DASHBOARD_HOTKEY } from '@inventory-platform/shell/hotkeys';
import type { MenuKey } from '../shared/bridge.types';

export interface MenuActions {
  sendKey(key: MenuKey): void;
  reload(): void;
  toggleFullscreen(): void;
  checkForUpdates(): void;
  about(): void;
}

/** Electron accelerator string for a page shortcut, e.g. `CmdOrCtrl+K`. */
export function accelerator(menuKey: MenuKey): string {
  const parts: string[] = [];
  if (menuKey.ctrlOrCmd) parts.push('CmdOrCtrl');
  if (menuKey.alt) parts.push('Alt');
  if (menuKey.shift) parts.push('Shift');
  parts.push(menuKey.key.length === 1 ? menuKey.key.toUpperCase() : menuKey.key);
  return parts.join('+');
}

/** The page shortcuts shown in the menu, straight from the shared table. */
export const MENU_PAGE_KEYS = {
  quickNav: { key: DASHBOARD_HOTKEY.quickNavToggleModKey, ctrlOrCmd: true } satisfies MenuKey,
  toggleSidebar: { key: DASHBOARD_HOTKEY.toggleSidebarModKey, ctrlOrCmd: true } satisfies MenuKey,
  calculator: { key: DASHBOARD_HOTKEY.calculatorToggleAltKey, alt: true } satisfies MenuKey,
  shortcutsHelp: { key: DASHBOARD_HOTKEY.shortcutsHelp } satisfies MenuKey,
} as const;

function pageItem(
  label: string,
  menuKey: MenuKey,
  actions: MenuActions,
): MenuItemConstructorOptions {
  return {
    label,
    accelerator: accelerator(menuKey),
    registerAccelerator: false,
    click: () => actions.sendKey(menuKey),
  };
}

export function buildMenuTemplate(
  actions: MenuActions,
  platform: NodeJS.Platform = process.platform,
): MenuItemConstructorOptions[] {
  const isMac = platform === 'darwin';

  const appMenu: MenuItemConstructorOptions[] = isMac
    ? [
        {
          label: 'StockKart',
          submenu: [
            { label: 'About StockKart', click: () => actions.about() },
            { label: 'Check for Updates…', click: () => actions.checkForUpdates() },
            { type: 'separator' },
            { role: 'hide' },
            { role: 'hideOthers' },
            { role: 'unhide' },
          ],
        },
      ]
    : [];

  const file: MenuItemConstructorOptions = {
    label: 'File',
    submenu: [
      {
        label: 'Reload',
        accelerator: isMac ? 'CmdOrCtrl+R' : 'F5',
        registerAccelerator: false,
        click: () => actions.reload(),
      },
      {
        label: 'Full Screen',
        accelerator: isMac ? 'Ctrl+Cmd+F' : 'F11',
        registerAccelerator: false,
        click: () => actions.toggleFullscreen(),
      },
      // No "Close window" item on purpose: Cmd/Ctrl+W must not take the counter screen away
      // (shortcuts.ts swallows it). Quit stays explicit.
      { type: 'separator' },
      { role: 'quit' },
    ],
  };

  const edit: MenuItemConstructorOptions = {
    label: 'Edit',
    submenu: [
      { role: 'undo' },
      { role: 'redo' },
      { type: 'separator' },
      { role: 'cut' },
      { role: 'copy' },
      { role: 'paste' },
      { role: 'selectAll' },
    ],
  };

  const view: MenuItemConstructorOptions = {
    label: 'View',
    submenu: [
      pageItem('Quick Navigation', MENU_PAGE_KEYS.quickNav, actions),
      pageItem('Toggle Sidebar', MENU_PAGE_KEYS.toggleSidebar, actions),
      pageItem('Calculator', MENU_PAGE_KEYS.calculator, actions),
      { type: 'separator' },
      { role: 'zoomIn' },
      { role: 'zoomOut' },
      { role: 'resetZoom' },
    ],
  };

  const help: MenuItemConstructorOptions = {
    label: 'Help',
    role: 'help',
    submenu: [
      pageItem('Keyboard Shortcuts', MENU_PAGE_KEYS.shortcutsHelp, actions),
      ...(isMac
        ? []
        : [
            { type: 'separator' } as MenuItemConstructorOptions,
            { label: 'Check for Updates…', click: () => actions.checkForUpdates() },
            { label: 'About StockKart', click: () => actions.about() },
          ]),
    ],
  };

  return [...appMenu, file, edit, view, help];
}
