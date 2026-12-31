import type { KeyboardEvent as ReactKeyboardEvent } from 'react';

/** Regions that opt out of the global main-area navigator (nested grids, widgets, etc.). */
export const KEYBOARD_NAV_ATTR = 'data-keyboard-nav' as const;

/** Skip global handling; use for chat, rich widgets, or nested grid handlers. */
export const KEYBOARD_NAV_SKIP = 'skip' as const;
/** Excel-style table: ArrowUp/Down move by column; handled by a local listener. */
export const KEYBOARD_NAV_GRID = 'grid' as const;

/** ui-kit `Select` renders a button marked `data-sk-select`; it is a field like a native select. */
const LIST_FOCUSABLE_SELECTOR =
  'input:not([disabled]):not([type="hidden"]):not([type="button"]):not([type="submit"]):not([type="reset"]), select:not([disabled]), [data-sk-select]:not([disabled]), textarea:not([disabled])';

const GRID_FOCUSABLE_SELECTOR =
  'tbody input:not([disabled]):not([type="hidden"]), tbody select:not([disabled]), tbody button:not([disabled])';

/** The fields of one grid cell; GRID_FOCUSABLE_SELECTOR without the tbody scope. */
const GRID_CELL_FOCUSABLE_SELECTOR =
  'input:not([disabled]):not([type="hidden"]), select:not([disabled]), button:not([disabled])';

function baseSkipRules(el: HTMLElement, opts: { skipDialogs: boolean }): boolean {
  if (el.isContentEditable) return true;
  if (el.closest('[contenteditable="true"]')) return true;
  if (el.closest(`[${KEYBOARD_NAV_ATTR}="${KEYBOARD_NAV_SKIP}"]`)) return true;
  if (opts.skipDialogs) {
    // A screen shown as a layer over its page (`data-page-layer`) keeps the page's field keys.
    if (el.closest('[role="dialog"]:not([data-page-layer])')) return true;
    if (el.closest('[role="alertdialog"]')) return true;
  }
  if (el.closest('[role="listbox"]')) return true;
  if (el.closest('[role="menu"]')) return true;
  if (el.closest('[role="menubar"]')) return true;
  if (el.closest('[role="grid"]')) return true;
  if (el.closest('[role="tree"]')) return true;
  const t = el.tagName;
  if (t === 'INPUT') {
    const type = (el as HTMLInputElement).type?.toLowerCase();
    if (type === 'radio' || type === 'range' || type === 'file') return true;
  }
  return false;
}

/**
 * Dashboard `<main>`: skip when focus is inside a dialog so we don’t mix modal
 * fields with the rest of the page. Dialogs should use `FormKeyboardNavScope`.
 */
export function shouldSkipGlobalMainKeyboardNav(focused: Element | null): boolean {
  if (!focused || !(focused instanceof HTMLElement)) return true;
  return baseSkipRules(focused, { skipDialogs: true });
}

/**
 * `FormKeyboardNavScope` and Excel grids: same as global except dialog is
 * **not** skipped so Enter/↑/↓ work inside `EditModal` and similar.
 */
export function shouldSkipNestedFormKeyboardNav(focused: Element | null): boolean {
  if (!focused || !(focused instanceof HTMLElement)) return true;
  return baseSkipRules(focused, { skipDialogs: false });
}

/** @deprecated Use shouldSkipGlobalMainKeyboardNav or shouldSkipNestedFormKeyboardNav */
export function shouldSkipContainerKeyboardNav(focused: Element | null): boolean {
  return shouldSkipGlobalMainKeyboardNav(focused);
}

/**
 * Grid ArrowUp/Down: the field in the same table cell of the next (+1) or previous (-1) row.
 * Goes by cell position, not by counting fields: rows differ in how many fields they hold
 * (disabled inputs, per-row buttons), and a flat index then drifted one column per press.
 */
function focusSameCellInAdjacentRow(
  active: HTMLElement,
  container: HTMLElement,
  step: 1 | -1,
): void {
  const cell = active.closest('td');
  const row = cell?.parentElement;
  if (!cell || !(row instanceof HTMLTableRowElement) || !container.contains(row)) return;
  const rows = Array.from(row.parentElement?.children ?? []);
  const target = rows[rows.indexOf(row) + step];
  if (!(target instanceof HTMLTableRowElement)) return;
  const field = target.cells[cell.cellIndex]?.querySelector<HTMLElement>(
    GRID_CELL_FOCUSABLE_SELECTOR,
  );
  field?.focus();
}

/**
 * Enter: next field; Shift+Enter: previous. ArrowUp/Down: list = sequential;
 * grid = same table column, adjacent row.
 */
export function runFormKeyboardNavigation(
  e: ReactKeyboardEvent<HTMLElement> | KeyboardEvent,
  container: HTMLElement,
  mode: 'list' | 'grid',
): void {
  const active = document.activeElement as HTMLElement | null;
  if (!active || !container.contains(active)) return;

  const focusableSelector = mode === 'grid' ? GRID_FOCUSABLE_SELECTOR : LIST_FOCUSABLE_SELECTOR;

  const list = Array.from(container.querySelectorAll<HTMLElement>(focusableSelector));
  const idx = list.indexOf(active);
  if (idx < 0) return;

  const tag = active.tagName;

  if (e.key === 'Enter' && e.shiftKey) {
    if (tag === 'TEXTAREA') return;
    e.preventDefault();
    const prev = list[idx - 1];
    if (prev) prev.focus();
    return;
  }

  if (e.key === 'Enter' && !e.shiftKey) {
    // A closed ui-kit Select is a field like any other: Enter moves on instead of opening it
    // (Space or a click opens; inside the open list, focus is in a listbox and never gets here).
    if (
      tag === 'BUTTON' &&
      active.hasAttribute('data-sk-select') &&
      active.getAttribute('aria-expanded') !== 'true'
    ) {
      e.preventDefault();
      const next = list[idx + 1];
      if (next) next.focus();
      return;
    }
    if (tag === 'SELECT' || tag === 'BUTTON' || tag === 'TEXTAREA') return;
    if (tag === 'INPUT') {
      const it = (active as HTMLInputElement).type?.toLowerCase();
      if (it === 'checkbox' || it === 'radio') return;
    }
    e.preventDefault();
    const next = list[idx + 1];
    if (next) next.focus();
    return;
  }

  if (e.key === 'ArrowDown') {
    if (tag === 'TEXTAREA') return;
    e.preventDefault();
    if (mode === 'list') {
      const next = list[idx + 1];
      if (next) next.focus();
      return;
    }
    focusSameCellInAdjacentRow(active, container, 1);
    return;
  }

  if (e.key === 'ArrowUp') {
    if (tag === 'TEXTAREA') return;
    e.preventDefault();
    if (mode === 'list') {
      const prev = list[idx - 1];
      if (prev) prev.focus();
      return;
    }
    focusSameCellInAdjacentRow(active, container, -1);
  }
}
