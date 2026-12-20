import { describe, expect, it } from 'vitest';
import { productEntryView } from './productEntryView';

describe('productEntryView', () => {
  it.each([
    ['grid', 'grid', 'grid'],
    ['grid', 'list', 'list'],
    ['cards', 'grid', 'list'],
    ['cards', 'list', 'list'],
  ] as const)('entry %s with saved %s gives %s', (entry, saved, expected) => {
    expect(productEntryView(entry, saved)).toBe(expected);
  });
});
