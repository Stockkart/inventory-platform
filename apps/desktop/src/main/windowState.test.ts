import { describe, expect, it } from 'vitest';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import {
  boundsOnSomeDisplay,
  externalTarget,
  isAllowedNavigation,
  readWindowState,
  writeWindowState,
} from './windowState';

describe('window state file', () => {
  it('round-trips and tolerates a missing or broken file', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sk-window-'));
    const file = path.join(dir, 'nested', 'window-state.json');
    expect(readWindowState(file)).toEqual({});
    writeWindowState(file, { bounds: { x: 1, y: 2, width: 3, height: 4 }, maximized: true });
    expect(readWindowState(file)).toEqual({
      bounds: { x: 1, y: 2, width: 3, height: 4 },
      maximized: true,
    });
    fs.writeFileSync(file, '{not json');
    expect(readWindowState(file)).toEqual({});
    fs.rmSync(dir, { recursive: true });
  });
});

describe('boundsOnSomeDisplay', () => {
  const display = { x: 0, y: 0, width: 1920, height: 1080 };
  it('accepts bounds that mostly sit on a display and rejects an unplugged monitor', () => {
    expect(boundsOnSomeDisplay({ x: 100, y: 100, width: 1280, height: 800 }, [display])).toBe(true);
    expect(boundsOnSomeDisplay({ x: 2500, y: 0, width: 1280, height: 800 }, [display])).toBe(false);
    expect(boundsOnSomeDisplay({ x: 1800, y: 1000, width: 1280, height: 800 }, [display])).toBe(
      false,
    );
  });
});

describe('navigation rules', () => {
  it('opens only https pages outside the app', () => {
    expect(externalTarget('https://stockkart.co.in/help')).toBe('https://stockkart.co.in/help');
    expect(externalTarget('http://example.test')).toBeNull();
    expect(externalTarget('file:///etc/passwd')).toBeNull();
    expect(externalTarget(['javascript', 'alert(1)'].join(':'))).toBeNull();
    expect(externalTarget('not a url')).toBeNull();
  });

  it('lets the window show only the bundled app or the dev server', () => {
    expect(isAllowedNavigation('app://stockkart/dashboard/sell', undefined)).toBe(true);
    expect(isAllowedNavigation('app://stockkart', undefined)).toBe(true);
    expect(isAllowedNavigation('app://other/', undefined)).toBe(false);
    expect(isAllowedNavigation('https://stockkart.co.in/', undefined)).toBe(false);
    expect(isAllowedNavigation('http://localhost:4210/login', 'http://localhost:4210')).toBe(true);
    expect(isAllowedNavigation('http://localhost:4210/login', undefined)).toBe(false);
  });
});
