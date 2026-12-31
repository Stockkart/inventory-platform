/**
 * Dashboard keyboard shortcuts — define bindings here only.
 * Handlers (DashboardLayout) and help UI read from the same values.
 */
export const DASHBOARD_HOTKEY = {
  quickNavToggleModKey: 'k',
  quickNavOpenSlash: '/',
  toggleSidebarModKey: 'b',
  shortcutsHelp: '?',
  closeOverlay: 'Escape',
  /** Used as Cmd/Ctrl + Shift + F. F11 is deliberately not bound: macOS never
   *  delivers it (the OS claims it for Mission Control, and on laptop keyboards
   *  the function row is media keys), so one mod-based binding covers both
   *  platforms instead of two that behave differently. */
  toggleFullscreenModKey: 'f',
  /** Shown in help; US layout: Shift + ` (backquote) produces ~ */
  scanSellHidePurchaseKeyLabel: '~',
  /** Used as Alt + C. Cmd/Ctrl + Shift + C is Chrome's inspect-element and never
   *  reaches the page, so Alt is the only combo free on every platform. */
  calculatorToggleAltKey: 'c',
} as const;

export function getDashboardModLabel(): '⌘' | 'Ctrl' {
  if (typeof navigator === 'undefined') return 'Ctrl';
  return /Mac|iPhone|iPod|iPad/i.test(navigator.userAgent) ? '⌘' : 'Ctrl';
}

export function getAltLabel(): '⌥' | 'Alt' {
  if (typeof navigator === 'undefined') return 'Alt';
  return /Mac|iPhone|iPod|iPad/i.test(navigator.userAgent) ? '⌥' : 'Alt';
}

/**
 * Key name as the app spells it (`Ctrl+Shift+P`, `F8`, `Esc`) → chips for display, with the
 * platform's modifier labels (`⌘`, `⌥` on a Mac).
 */
export function keyNameToSegments(key: string, modLabel: string, altLabel: string): string[] {
  return key
    .split('+')
    .filter(Boolean)
    .map((part) => {
      if (part === 'Ctrl') return modLabel;
      if (part === 'Alt') return altLabel;
      if (part.toLowerCase() === 'escape') return 'Esc';
      return part;
    });
}

export type ShortcutHelpRow = {
  action: string;
  /** Each entry is one shortcut alternative (shown as key chips in order). */
  alternatives: string[][];
};

export function getShortcutHelpRows(modLabel: string, hrShop = false): ShortcutHelpRow[] {
  const h = DASHBOARD_HOTKEY;
  const rows: ShortcutHelpRow[] = [
    {
      action: 'Open quick navigation',
      alternatives: [[modLabel, h.quickNavToggleModKey.toUpperCase()], [h.quickNavOpenSlash]],
    },
    {
      action: 'Toggle sidebar',
      alternatives: [[modLabel, h.toggleSidebarModKey.toUpperCase()]],
    },
    {
      action: 'Show this help',
      alternatives: [[h.shortcutsHelp]],
    },
    {
      action: 'Close dialog / palette',
      alternatives: [['Esc']],
    },
    {
      action: 'Open calculator',
      alternatives: [['Alt', h.calculatorToggleAltKey.toUpperCase()]],
    },
    {
      action: 'Toggle full screen',
      alternatives: [[modLabel, 'Shift', h.toggleFullscreenModKey.toUpperCase()]],
    },
    {
      // Esc only ever leaves fullscreen: browsers reserve it for exiting and it
      // grants no user activation, so it cannot be used to enter.
      action: 'Exit full screen',
      alternatives: [['Esc']],
    },
  ];
  if (!hrShop) {
    rows.push({
      action:
        'Scan & Sell: hide or show purchase scheme, purchase add. discount and margins (sale fields stay visible)',
      alternatives: [[h.scanSellHidePurchaseKeyLabel]],
    });
  }
  return rows;
}

export type QuickNavFooterHint = { keys: string[]; description: string };

export function getQuickNavFooterHints(modLabel: string): QuickNavFooterHint[] {
  const h = DASHBOARD_HOTKEY;
  return [
    { keys: ['↑', '↓'], description: 'move' },
    { keys: ['Enter'], description: 'open' },
    { keys: ['Alt', '1–9'], description: 'jump' },
    {
      keys: [modLabel, h.quickNavToggleModKey.toUpperCase()],
      description: 'toggle',
    },
  ];
}

/** Match Cmd/Ctrl+letter (case-insensitive on `key`). */
export function isModLetter(e: KeyboardEvent, letter: string): boolean {
  const mod = e.metaKey || e.ctrlKey;
  return mod && e.key.toLowerCase() === letter.toLowerCase();
}

/** Match Cmd/Ctrl + Shift + F. Shift keeps it clear of Cmd/Ctrl+F (browser find). */
export function isFullscreenHotkey(e: KeyboardEvent): boolean {
  if (!e.shiftKey) return false;
  return isModLetter(e, DASHBOARD_HOTKEY.toggleFullscreenModKey);
}

/**
 * Match Alt+C. Compared on `e.code` because macOS turns Alt+C into 'ç', so the
 * letter never appears in `e.key` — which is why this cannot reuse `isModLetter`.
 */
export function isCalculatorToggle(e: KeyboardEvent): boolean {
  if (e.metaKey || e.ctrlKey || !e.altKey) return false;
  return e.code === `Key${DASHBOARD_HOTKEY.calculatorToggleAltKey.toUpperCase()}`;
}

export function isQuickNavSlash(e: KeyboardEvent): boolean {
  const mod = e.metaKey || e.ctrlKey;
  return !mod && !e.altKey && e.key === DASHBOARD_HOTKEY.quickNavOpenSlash;
}

export function isShortcutsHelp(e: KeyboardEvent): boolean {
  return e.key === DASHBOARD_HOTKEY.shortcutsHelp;
}

/** US keyboard: Shift + ` → ~. Also matches `e.key === '~'`. */
export function isScanSellHidePurchaseKey(e: KeyboardEvent): boolean {
  if (e.metaKey || e.ctrlKey || e.altKey) return false;
  if (e.key === '~') return true;
  return e.code === 'Backquote' && e.shiftKey;
}

/** Skip tilde shortcut when typing in a text-like field. */
export function shouldSkipScanSellHidePurchaseKey(activeElement: Element | null): boolean {
  if (!activeElement || !(activeElement instanceof HTMLElement)) {
    return false;
  }
  if (activeElement.isContentEditable) return true;
  const tag = activeElement.tagName;
  if (tag === 'TEXTAREA') return true;
  if (tag !== 'INPUT') return false;
  const t = (activeElement as HTMLInputElement).type;
  return (
    t === 'text' ||
    t === 'search' ||
    t === 'url' ||
    t === 'tel' ||
    t === 'email' ||
    t === 'password' ||
    t === 'number' ||
    t === 'date' ||
    t === 'datetime-local' ||
    t === 'time' ||
    t === '' // default is text
  );
}
