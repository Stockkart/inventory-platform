/**
 * Pure helpers for window.ts: saved window state and the navigation rules. Kept free of any
 * `electron` import so they can be unit-tested in plain Node.
 */
import * as fs from 'node:fs';
import * as path from 'node:path';
import { APP_ORIGIN } from './protocol';

/** Same shape as Electron.Rectangle, without importing electron. */
export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface WindowState {
  bounds?: Rect;
  maximized?: boolean;
}

export const DEFAULT_SIZE = { width: 1280, height: 800 };
export const MIN_SIZE = { width: 960, height: 600 };

export function windowStateFile(userDataDir: string): string {
  return path.join(userDataDir, 'window-state.json');
}

export function readWindowState(file: string): WindowState {
  try {
    const parsed: unknown = JSON.parse(fs.readFileSync(file, 'utf8'));
    if (parsed && typeof parsed === 'object') return parsed as WindowState;
  } catch {
    // first launch, or an unreadable file: start with defaults
  }
  return {};
}

export function writeWindowState(file: string, state: WindowState): void {
  try {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, JSON.stringify(state));
  } catch {
    // not worth failing the app over
  }
}

/** Saved bounds are only reused when they still lie (mostly) on a connected display. */
export function boundsOnSomeDisplay(bounds: Rect, displays: Rect[]): boolean {
  return displays.some((d) => {
    const overlapW = Math.min(bounds.x + bounds.width, d.x + d.width) - Math.max(bounds.x, d.x);
    const overlapH = Math.min(bounds.y + bounds.height, d.y + d.height) - Math.max(bounds.y, d.y);
    return overlapW > 200 && overlapH > 200;
  });
}

/** Where an external navigation may go: https pages only, opened outside the app. */
export function externalTarget(url: string): string | null {
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' ? parsed.toString() : null;
  } catch {
    return null;
  }
}

/** URLs the window itself may show: the bundled app, or the Vite dev server in development. */
export function isAllowedNavigation(url: string, devUrl: string | undefined): boolean {
  return (
    url.startsWith(APP_ORIGIN + '/') || url === APP_ORIGIN || (!!devUrl && url.startsWith(devUrl))
  );
}
