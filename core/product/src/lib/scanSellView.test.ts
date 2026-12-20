import { describe, expect, it } from 'vitest';
import { scanSellEntryView } from './scanSellView';

describe('scanSellEntryView', () => {
  it.each([
    ['grid', 'grid', 'grid'],
    ['grid', 'list', 'list'],
    ['cards', 'grid', 'list'],
    ['cards', 'list', 'list'],
  ] as const)('entry %s with saved %s gives %s', (entry, saved, expected) => {
    expect(scanSellEntryView(entry, saved)).toBe(expected);
  });
});
