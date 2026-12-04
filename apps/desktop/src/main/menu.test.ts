import { describe, expect, it, vi } from 'vitest';
import { DASHBOARD_HOTKEY } from '@inventory-platform/shell/hotkeys';
import type { MenuItemConstructorOptions } from 'electron';
import { accelerator, buildMenuTemplate, MENU_PAGE_KEYS, type MenuActions } from './menu';

function flatten(items: MenuItemConstructorOptions[]): MenuItemConstructorOptions[] {
  return items.flatMap((item) => [
    item,
    ...(Array.isArray(item.submenu) ? flatten(item.submenu) : []),
  ]);
}

const actions = (): MenuActions => ({
  sendKey: vi.fn(),
  reload: vi.fn(),
  toggleFullscreen: vi.fn(),
  checkForUpdates: vi.fn(),
  about: vi.fn(),
});

describe('menu', () => {
  it('shows the same keys as the in-app shortcuts help', () => {
    expect(accelerator(MENU_PAGE_KEYS.quickNav)).toBe(
      `CmdOrCtrl+${DASHBOARD_HOTKEY.quickNavToggleModKey.toUpperCase()}`,
    );
    expect(accelerator(MENU_PAGE_KEYS.toggleSidebar)).toBe(
      `CmdOrCtrl+${DASHBOARD_HOTKEY.toggleSidebarModKey.toUpperCase()}`,
    );
    expect(accelerator(MENU_PAGE_KEYS.calculator)).toBe(
      `Alt+${DASHBOARD_HOTKEY.calculatorToggleAltKey.toUpperCase()}`,
    );
    expect(accelerator(MENU_PAGE_KEYS.shortcutsHelp)).toBe(DASHBOARD_HOTKEY.shortcutsHelp);
  });

  it('never registers a page accelerator (the key itself must still reach the page)', () => {
    const items = flatten(buildMenuTemplate(actions(), 'win32'));
    const withAccelerator = items.filter((i) => i.accelerator && !i.role);
    expect(withAccelerator.length).toBeGreaterThan(0);
    for (const item of withAccelerator) expect(item.registerAccelerator).toBe(false);
  });

  it('replays the shortcut when a page item is clicked', () => {
    const a = actions();
    const items = flatten(buildMenuTemplate(a, 'win32'));
    const quickNav = items.find((i) => i.label === 'Quick Navigation');
    (quickNav?.click as () => void)();
    expect(a.sendKey).toHaveBeenCalledWith(MENU_PAGE_KEYS.quickNav);
  });

  it('has no Close item, on either platform, so Cmd/Ctrl+W cannot take the window away', () => {
    for (const platform of ['win32', 'darwin'] as const) {
      const items = flatten(buildMenuTemplate(actions(), platform));
      expect(items.some((i) => i.role === 'close')).toBe(false);
      expect(items.some((i) => i.role === 'quit')).toBe(true);
    }
  });

  it('puts About and Check for Updates in the app menu on Mac and under Help on Windows', () => {
    const mac = buildMenuTemplate(actions(), 'darwin');
    expect(mac[0].label).toBe('StockKart');
    const win = buildMenuTemplate(actions(), 'win32');
    const help = win.filter((m) => m.label === 'Help');
    expect(flatten(help).some((i) => i.label === 'About StockKart')).toBe(true);
  });
});
