/**
 * Page shortcuts: a page declares the keys it offers while it is open; the shell binds them,
 * shows them in the key strip at the bottom of the page and lists them under "This page" in the
 * `?` help. One declaration, three uses.
 *
 * Each shortcut names a desktop key (`F8`) and, optionally, a browser key (`Alt+P`). The key in
 * use is the desktop one when the host can deliver it (`getDevice().canCapture`), otherwise the
 * browser one. The desktop app delivers every F-key; browsers keep several for themselves.
 *
 * Page shortcuts run before the dashboard's own handlers (favourite pages, palette): the listener
 * sits on `window` in the capture phase, which fires before the dashboard's `document` capture
 * listeners. They never run while a dialog or a Select list is open, and not while typing in a
 * text field unless the shortcut says `allowInInputs` (F-keys and Alt chords type nothing).
 *
 * A screen shown as a layer over its page (the cafe order panel over the Dine In board) declares
 * its keys with `{ layer: true }` and marks its dialog element with `data-page-layer`: its keys
 * run while that layer is open and stay quiet under any other dialog; the page's own keys are
 * quiet under the layer as under any dialog. The layer shows its own hints, so its keys are not
 * in the shell's strip (cafe-dine-in-ux E-R2).
 */
import { useEffect, useMemo, useSyncExternalStore } from 'react';
import { getDevice, normalizeKeyName, type KeyName } from '@inventory-platform/device';

export interface PageShortcut {
  /** Stable id, e.g. `scan-sell.payment`. */
  id: string;
  /** Short label for the strip and the help: "Payment". */
  label: string;
  /** Key in the desktop app. */
  desktop: KeyName;
  /** Key in a browser when `desktop` is one a browser reserves. Defaults to `desktop`. */
  browser?: KeyName;
  run: () => void;
  /** Run even while the focus is in a text field. Only for keys that type nothing. */
  allowInInputs?: boolean;
  /** Show as a chip in the strip (default true). */
  showInStrip?: boolean;
}

export interface ResolvedShortcut extends PageShortcut {
  /** The key in use on this host. */
  key: KeyName;
}

export function resolveShortcutKey(
  shortcut: Pick<PageShortcut, 'desktop' | 'browser'>,
  canCapture: (key: KeyName) => boolean,
): KeyName {
  if (canCapture(shortcut.desktop)) return normalizeKeyName(shortcut.desktop);
  return normalizeKeyName(shortcut.browser ?? shortcut.desktop);
}

const KEY_ALIASES: Record<string, string> = {
  esc: 'escape',
  return: 'enter',
  del: 'delete',
  space: ' ',
};

/** Does this keyboard event spell `key` (`F8`, `Alt+P`, `Ctrl+Enter`, `3`)? `Ctrl` is Cmd on a Mac. */
export function matchesKey(
  e: Pick<KeyboardEvent, 'key' | 'ctrlKey' | 'metaKey' | 'altKey' | 'shiftKey'>,
  key: KeyName,
  isMac: boolean,
): boolean {
  const parts = normalizeKeyName(key).split('+');
  const main = parts.pop() ?? '';
  const wantCtrl = parts.includes('Ctrl');
  const wantAlt = parts.includes('Alt');
  const wantShift = parts.includes('Shift');
  const mod = isMac ? e.metaKey : e.ctrlKey;
  const otherMod = isMac ? e.ctrlKey : e.metaKey;
  if (mod !== wantCtrl || e.altKey !== wantAlt || otherMod) return false;
  // Shift is part of the chord only when named; a plain letter must not match Shift+letter, but
  // a single character that needs Shift to type (`?`) is compared by the produced character.
  const pressed = e.key.toLowerCase();
  const wanted = (KEY_ALIASES[main.toLowerCase()] ?? main).toLowerCase();
  if (main.length === 1 && !wantShift) {
    return pressed === wanted;
  }
  if (e.shiftKey !== wantShift) return false;
  return pressed === wanted;
}

export function isMacPlatform(): boolean {
  if (typeof navigator === 'undefined') return false;
  return /Mac|iPhone|iPod|iPad/i.test(navigator.userAgent);
}

/** Marks the dialog element of a screen shown as a layer over its page. */
export const PAGE_LAYER_ATTR = 'data-page-layer';

const ANY_DIALOG = '[role="dialog"], [role="alertdialog"], [aria-modal="true"]';
/** Every dialog but a page layer: what a layer's own keys, tours and fields treat as "a dialog". */
export const DIALOG_OVER_PAGE = `[role="dialog"]:not([${PAGE_LAYER_ATTR}]), [role="alertdialog"], [aria-modal="true"]:not([${PAGE_LAYER_ATTR}])`;

/** Where a page shortcut must stay quiet: dialogs, open option lists, and (by default) text input. */
export function shouldIgnoreShortcut(
  target: Element | null,
  shortcut: Pick<PageShortcut, 'allowInInputs'>,
  doc: Pick<Document, 'querySelector'> = document,
  layer = false,
): boolean {
  if (doc.querySelector(layer ? DIALOG_OVER_PAGE : ANY_DIALOG)) return true;
  if (!(target instanceof HTMLElement)) return false;
  if (target.closest('[role="listbox"], [role="menu"]')) return true;
  if (shortcut.allowInInputs) return false;
  if (target.isContentEditable) return true;
  const tag = target.tagName;
  if (tag === 'TEXTAREA' || tag === 'SELECT') return true;
  if (tag === 'INPUT') {
    const type = (target as HTMLInputElement).type;
    return !['checkbox', 'radio', 'button', 'submit', 'reset', 'range', 'file'].includes(type);
  }
  return false;
}

// ---------------------------------------------------------------------------
// Store: the registrations of the pages currently mounted (normally one).
// ---------------------------------------------------------------------------

type Registration = { shortcuts: ResolvedShortcut[]; layer: boolean };

const registrations = new Set<Registration>();
const subscribers = new Set<() => void>();
let snapshot: ResolvedShortcut[] = [];

function recompute() {
  snapshot = Array.from(registrations)
    .filter((r) => !r.layer)
    .flatMap((r) => r.shortcuts);
  for (const notify of subscribers) notify();
}

function subscribe(notify: () => void) {
  subscribers.add(notify);
  return () => subscribers.delete(notify);
}

const EMPTY: ResolvedShortcut[] = [];

/** Shortcuts of the page(s) currently open, with the key in use. For the strip and the help. */
export function usePageShortcutList(): ResolvedShortcut[] {
  return useSyncExternalStore(
    subscribe,
    () => snapshot,
    () => EMPTY,
  );
}

/** Test helper. */
export function resetPageShortcutsForTests() {
  registrations.clear();
  snapshot = [];
}

/** Resolve a page's shortcuts for this host (exported for tests and the hook). */
export function resolveShortcuts(
  shortcuts: PageShortcut[],
  canCapture: (key: KeyName) => boolean = (k) => getDevice().canCapture(k),
): ResolvedShortcut[] {
  return shortcuts.map((s) => ({ ...s, key: resolveShortcutKey(s, canCapture) }));
}

/** Handle one keydown against the resolved list; returns the shortcut that ran, if any. */
export function dispatchShortcut(
  e: KeyboardEvent,
  shortcuts: ResolvedShortcut[],
  isMac: boolean,
  doc: Pick<Document, 'querySelector'> = document,
  layer = false,
): ResolvedShortcut | null {
  if (e.defaultPrevented || e.repeat) return null;
  const target = (e.target instanceof Element ? e.target : null) ?? null;
  for (const s of shortcuts) {
    if (!matchesKey(e, s.key, isMac)) continue;
    if (shouldIgnoreShortcut(target, s, doc, layer)) return null;
    e.preventDefault();
    e.stopPropagation();
    s.run();
    return s;
  }
  return null;
}

/**
 * Declare the shortcuts of the current page. Pass a memoised array; the latest `run` functions
 * are used even when the array identity changes, so handlers may close over fresh state.
 */
export function usePageShortcuts(
  shortcuts: PageShortcut[],
  options: { layer?: boolean } = {},
): ResolvedShortcut[] {
  const resolved = useMemo(() => resolveShortcuts(shortcuts), [shortcuts]);
  const layer = options.layer === true;

  useEffect(() => {
    const registration: Registration = { shortcuts: resolved, layer };
    registrations.add(registration);
    recompute();
    const isMac = isMacPlatform();
    const onKeyDown = (e: KeyboardEvent) => {
      dispatchShortcut(e, registration.shortcuts, isMac, document, layer);
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => {
      window.removeEventListener('keydown', onKeyDown, true);
      registrations.delete(registration);
      recompute();
    };
  }, [resolved, layer]);

  return resolved;
}
