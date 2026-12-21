/** @vitest-environment jsdom */
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ScanSellShortcutBar } from './ScanSellShortcutBar';

const KEYS: [string, string, string][] = [
  ['new', 'New bill', 'F2'],
  ['customer', 'Customer', 'F4'],
  ['price', 'Price', 'F6'],
  ['qty', 'Qty', 'F7'],
  ['payment', 'Payment', 'F8'],
  ['clear', 'Clear cart', 'F9'],
  ['scan', 'Scan box', 'Esc'],
];

describe('ScanSellShortcutBar', () => {
  it('renders one labelled button per shortcut and calls its own handler', () => {
    const runs = KEYS.map(() => vi.fn());
    render(
      <ScanSellShortcutBar
        shortcuts={KEYS.map(([id, label, desktop], i) => ({
          id,
          label,
          desktop,
          run: runs[i],
        }))}
      />,
    );
    expect(screen.getAllByRole('button')).toHaveLength(7);
    KEYS.forEach(([, label, desktop], i) => {
      fireEvent.click(screen.getByRole('button', { name: `${label} (${desktop})` }));
      expect(runs[i]).toHaveBeenCalledTimes(1);
    });
  });
});
