import { afterEach, describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { getDevice, installDevice, resetDeviceForTests, type Device } from './device';
import { BROWSER_RESERVED_KEYS, isReservedKey, normalizeKeyName } from './keys';
import { createWebDevice } from './web';
// Registers the host detection that `getDevice()` falls back to, as the package entry does.
import './desktop';

afterEach(() => {
  resetDeviceForTests();
});

describe('getDevice', () => {
  it('returns the web device when nothing was installed', () => {
    expect(getDevice().host).toBe('web');
    expect(getDevice().externalSignIn).toBe(true);
    expect(getDevice().updates).toBeUndefined();
  });

  it('returns the installed device afterwards, and the newest install wins', () => {
    const first: Device = { ...createWebDevice(), host: 'desktop', version: '1.0.0' };
    const second: Device = { ...createWebDevice(), host: 'desktop', version: '1.0.1' };
    installDevice(first);
    expect(getDevice().version).toBe('1.0.0');
    installDevice(second);
    expect(getDevice().version).toBe('1.0.1');
  });
});

describe('web device canCapture', () => {
  it('is false for every key a browser reserves, whatever the spelling', () => {
    const web = createWebDevice();
    for (const key of BROWSER_RESERVED_KEYS) {
      expect(web.canCapture(key)).toBe(false);
      expect(web.canCapture(key.toLowerCase())).toBe(false);
      expect(web.canCapture(key.split('+').reverse().join('+'))).toBe(false);
    }
  });

  it('is true for plain letters, digits and the F-keys a browser leaves alone', () => {
    const web = createWebDevice();
    for (const key of ['A', 'k', '7', 'F2', 'F10', 'Ctrl+K', 'Ctrl+B', 'Alt+C', '?']) {
      expect(web.canCapture(key)).toBe(true);
    }
  });

  // Feature: desktop-app, Property 1: a key is captured by the browser exactly when its canonical
  // spelling is not in the reserved list; the answer never depends on case or modifier order.
  it('agrees with the reserved list for any chord, in any spelling', () => {
    const web = createWebDevice();
    const modifier = fc.constantFrom('Ctrl', 'ctrl', 'Cmd', 'Alt', 'alt', 'Shift', 'shift');
    const mainKey = fc.oneof(
      fc.constantFrom(...'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'.split('')),
      fc.constantFrom(...'abcdefghijklmnopqrstuvwxyz'.split('')),
      fc.integer({ min: 1, max: 12 }).map((n) => `F${n}`),
    );
    const chord = fc
      .tuple(fc.uniqueArray(modifier, { maxLength: 3 }), mainKey)
      .map(([mods, key]) => [...mods, key].join('+'));
    fc.assert(
      fc.property(chord, (key) => {
        const reserved = isReservedKey(key, BROWSER_RESERVED_KEYS);
        expect(web.canCapture(key)).toBe(!reserved);
        expect(normalizeKeyName(key)).toBe(normalizeKeyName(normalizeKeyName(key)));
      }),
      { numRuns: 200 },
    );
  });
});

describe('normalizeKeyName', () => {
  it('orders modifiers Ctrl, Alt, Shift and upper-cases the key', () => {
    expect(normalizeKeyName('shift+ctrl+t')).toBe('Ctrl+Shift+T');
    expect(normalizeKeyName('cmd+p')).toBe('Ctrl+P');
    expect(normalizeKeyName('alt + c')).toBe('Alt+C');
    expect(normalizeKeyName('f5')).toBe('F5');
    expect(normalizeKeyName('')).toBe('');
  });
});
