// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import fc from 'fast-check';
import { BROWSER_RESERVED_KEYS, createWebDevice, isReservedKey } from '@inventory-platform/device';
import {
  PAGE_LAYER_ATTR,
  dispatchShortcut,
  matchesKey,
  resetPageShortcutsForTests,
  resolveShortcutKey,
  resolveShortcuts,
  shouldIgnoreShortcut,
  type PageShortcut,
} from './pageShortcuts';

afterEach(() => resetPageShortcutsForTests());

const key = (k: string, mods: Partial<KeyboardEvent> = {}) => ({
  key: k,
  ctrlKey: false,
  metaKey: false,
  altKey: false,
  shiftKey: false,
  ...mods,
});

describe('resolveShortcutKey', () => {
  const desktop = () => true;
  const web = createWebDevice().canCapture;

  it('uses the desktop key when the host can deliver it, else the browser key', () => {
    const s = { desktop: 'F8', browser: 'Alt+P' };
    expect(resolveShortcutKey(s, desktop)).toBe('F8');
    expect(resolveShortcutKey(s, web)).toBe('F8'); // browsers leave F8 alone
    expect(resolveShortcutKey({ desktop: 'F5', browser: 'Alt+N' }, web)).toBe('Alt+N');
    expect(resolveShortcutKey({ desktop: 'F5' }, web)).toBe('F5'); // nothing better declared
  });

  // Feature: keyboard-first-counter, Property 1: on the web, a shortcut with a browser alternative
  // never resolves to a key the browser reserves.
  it('never resolves to a reserved key on the web when an alternative exists', () => {
    const fkey = fc.integer({ min: 1, max: 12 }).map((n) => `F${n}`);
    const alt = fc.constantFrom(...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('')).map((c) => `Alt+${c}`);
    fc.assert(
      fc.property(fkey, alt, (desktop, browser) => {
        const resolved = resolveShortcutKey({ desktop, browser }, web);
        return !isReservedKey(resolved, BROWSER_RESERVED_KEYS);
      }),
      { numRuns: 200 },
    );
  });
});

describe('matchesKey', () => {
  it('matches F-keys, digits, Enter and Escape without modifiers', () => {
    expect(matchesKey(key('F8'), 'F8', false)).toBe(true);
    expect(matchesKey(key('F8', { shiftKey: true }), 'F8', false)).toBe(false);
    expect(matchesKey(key('3'), '3', false)).toBe(true);
    expect(matchesKey(key('Enter'), 'Enter', false)).toBe(true);
    expect(matchesKey(key('Escape'), 'Esc', false)).toBe(true);
    expect(matchesKey(key('a'), 'F8', false)).toBe(false);
  });

  it('treats Ctrl as Cmd on a Mac and Ctrl elsewhere', () => {
    expect(matchesKey(key('Enter', { ctrlKey: true }), 'Ctrl+Enter', false)).toBe(true);
    expect(matchesKey(key('Enter', { metaKey: true }), 'Ctrl+Enter', false)).toBe(false);
    expect(matchesKey(key('Enter', { metaKey: true }), 'Ctrl+Enter', true)).toBe(true);
    expect(matchesKey(key('Enter', { ctrlKey: true }), 'Ctrl+Enter', true)).toBe(false);
  });

  it('matches Alt chords case-insensitively and refuses extra modifiers', () => {
    expect(matchesKey(key('p', { altKey: true }), 'Alt+P', false)).toBe(true);
    expect(matchesKey(key('P', { altKey: true, shiftKey: true }), 'Alt+P', false)).toBe(true);
    expect(matchesKey(key('p', { altKey: true, ctrlKey: true }), 'Alt+P', false)).toBe(false);
    expect(matchesKey(key('p'), 'Alt+P', false)).toBe(false);
  });
});

describe('shouldIgnoreShortcut', () => {
  const noDialog = { querySelector: () => null } as unknown as Document;
  const withDialog = { querySelector: () => ({}) } as unknown as Document;

  it('is quiet while a dialog is open or focus is in an option list', () => {
    expect(shouldIgnoreShortcut(null, {}, withDialog)).toBe(true);
    const list = document.createElement('div');
    list.setAttribute('role', 'listbox');
    const option = document.createElement('button');
    list.appendChild(option);
    expect(shouldIgnoreShortcut(option, { allowInInputs: true }, noDialog)).toBe(true);
  });

  it("a layer's keys run in the layer and stay quiet under a dialog opened in it", () => {
    const layer = document.createElement('div');
    layer.setAttribute('role', 'dialog');
    layer.setAttribute('aria-modal', 'true');
    layer.setAttribute(PAGE_LAYER_ATTR, '');
    document.body.appendChild(layer);
    try {
      // The page's own keys are quiet under the layer, as under any dialog.
      expect(shouldIgnoreShortcut(null, {}, document)).toBe(true);
      expect(shouldIgnoreShortcut(null, {}, document, true)).toBe(false);
      const inner = document.createElement('div');
      inner.setAttribute('role', 'dialog');
      inner.setAttribute('aria-modal', 'true');
      layer.appendChild(inner);
      expect(shouldIgnoreShortcut(null, {}, document, true)).toBe(true);
    } finally {
      layer.remove();
    }
  });

  it('is quiet in text fields unless the shortcut allows it', () => {
    const input = document.createElement('input');
    input.type = 'text';
    expect(shouldIgnoreShortcut(input, {}, noDialog)).toBe(true);
    expect(shouldIgnoreShortcut(input, { allowInInputs: true }, noDialog)).toBe(false);
    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    expect(shouldIgnoreShortcut(checkbox, {}, noDialog)).toBe(false);
    const button = document.createElement('button');
    expect(shouldIgnoreShortcut(button, {}, noDialog)).toBe(false);
  });
});

describe('dispatchShortcut', () => {
  const noDialog = { querySelector: () => null } as unknown as Document;

  function event(k: string, mods: Partial<KeyboardEvent> = {}, target: Element | null = null) {
    const e = new KeyboardEvent('keydown', { key: k, cancelable: true, ...mods });
    Object.defineProperty(e, 'target', { value: target });
    return e;
  }

  it('runs the matching shortcut once and stops the event', () => {
    const run = vi.fn();
    const shortcuts: PageShortcut[] = [{ id: 'a', label: 'A', desktop: 'F8', run }];
    const resolved = resolveShortcuts(shortcuts, () => true);
    const e = event('F8');
    const stop = vi.spyOn(e, 'stopPropagation');
    expect(dispatchShortcut(e, resolved, false, noDialog)?.id).toBe('a');
    expect(run).toHaveBeenCalledTimes(1);
    expect(e.defaultPrevented).toBe(true);
    expect(stop).toHaveBeenCalled();
    expect(dispatchShortcut(event('F9'), resolved, false, noDialog)).toBeNull();
  });

  it('ignores repeats and keys already handled', () => {
    const run = vi.fn();
    const resolved = resolveShortcuts([{ id: 'a', label: 'A', desktop: 'F8', run }], () => true);
    expect(dispatchShortcut(event('F8', { repeat: true }), resolved, false, noDialog)).toBeNull();
    const handled = event('F8');
    handled.preventDefault();
    expect(dispatchShortcut(handled, resolved, false, noDialog)).toBeNull();
    expect(run).not.toHaveBeenCalled();
  });

  it('skips a text field unless allowed', () => {
    const run = vi.fn();
    const input = document.createElement('input');
    const quiet = resolveShortcuts([{ id: 'a', label: 'A', desktop: 'F8', run }], () => true);
    expect(dispatchShortcut(event('F8', {}, input), quiet, false, noDialog)).toBeNull();
    const loud = resolveShortcuts(
      [{ id: 'a', label: 'A', desktop: 'F8', run, allowInInputs: true }],
      () => true,
    );
    expect(dispatchShortcut(event('F8', {}, input), loud, false, noDialog)?.id).toBe('a');
  });
});
