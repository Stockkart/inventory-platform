import { act, cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { EntryLayoutSwitch } from './EntryLayoutSwitch';
import { ENTRY_LAYOUT_ATTR, setEntryLayout } from '../utils/entryLayout';

let store: Record<string, string>;

beforeEach(() => {
  store = {};
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => (k in store ? store[k] : null),
    setItem: (k: string, v: string) => {
      store[k] = v;
    },
    removeItem: (k: string) => {
      delete store[k];
    },
  });
  vi.stubGlobal(
    'matchMedia',
    vi.fn(() => ({
      matches: false,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
    })),
  );
});

afterEach(() => {
  cleanup();
  document.documentElement.removeAttribute(ENTRY_LAYOUT_ATTR);
  vi.unstubAllGlobals();
});

describe('EntryLayoutSwitch', () => {
  it('renders Grid and Cards options, Grid active by default', () => {
    render(<EntryLayoutSwitch />);
    expect(screen.getByRole('button', { name: /grid/i })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: /cards/i })).toHaveAttribute('aria-pressed', 'false');
  });

  it('clicking Cards saves the choice, sets the attribute and updates the active option', async () => {
    render(<EntryLayoutSwitch />);
    await userEvent.click(screen.getByRole('button', { name: /cards/i }));
    expect(store['sk-entry-layout']).toBe('cards');
    expect(document.documentElement.getAttribute(ENTRY_LAYOUT_ATTR)).toBe('cards');
    expect(screen.getByRole('button', { name: /cards/i })).toHaveAttribute('aria-pressed', 'true');
    await userEvent.click(screen.getByRole('button', { name: /grid/i }));
    expect(store['sk-entry-layout']).toBe('grid');
    expect(screen.getByRole('button', { name: /grid/i })).toHaveAttribute('aria-pressed', 'true');
  });

  it('reflects a layout set elsewhere (attribute and storage)', () => {
    store['sk-entry-layout'] = 'cards';
    render(<EntryLayoutSwitch />);
    expect(screen.getByRole('button', { name: /cards/i })).toHaveAttribute('aria-pressed', 'true');
    act(() => setEntryLayout('grid'));
    expect(screen.getByRole('button', { name: /grid/i })).toHaveAttribute('aria-pressed', 'true');
  });
});
