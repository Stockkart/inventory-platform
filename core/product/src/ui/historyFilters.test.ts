import { describe, expect, it } from 'vitest';
import {
  EMPTY_HISTORY_FILTERS,
  hasActiveHistoryFilters,
  matchesRegexField,
  validateHistoryFilters,
  type HistoryFilters,
  type HistoryTab,
} from './historyFilters';

const TABS: HistoryTab[] = [
  'saleHistory',
  'purchaseHistory',
  'customerReturnHistory',
  'vendorReturnHistory',
];
const withFilters = (patch: Partial<HistoryFilters>): HistoryFilters => ({
  ...EMPTY_HISTORY_FILTERS,
  ...patch,
});

describe('history filters: product', () => {
  it('starts empty', () => {
    expect(EMPTY_HISTORY_FILTERS.product).toBe('');
  });

  it('counts as an active filter on every tab', () => {
    for (const tab of TABS) {
      expect(hasActiveHistoryFilters(EMPTY_HISTORY_FILTERS, tab)).toBe(false);
      expect(hasActiveHistoryFilters(withFilters({ product: 'crocin' }), tab)).toBe(true);
      // spaces alone are not a search
      expect(hasActiveHistoryFilters(withFilters({ product: '   ' }), tab)).toBe(false);
    }
    expect(hasActiveHistoryFilters(withFilters({ product: 'crocin' }))).toBe(true);
  });

  it('is refused with a plain message when it cannot be searched for', () => {
    for (const tab of TABS) {
      expect(validateHistoryFilters(withFilters({ product: 'crocin (' }), tab)).toBe(
        'Product search is not valid — try part of the product name.',
      );
      expect(validateHistoryFilters(withFilters({ product: 'crocin 650' }), tab)).toBeNull();
    }
  });

  it('finds a return by any of its lines, and none when it has no lines', () => {
    const lines = ['Crocin Advance', 'Volini Gel 30g', null];
    expect(matchesRegexField('volini', ...lines)).toBe(true);
    expect(matchesRegexField('VOLINI', ...lines)).toBe(true);
    expect(matchesRegexField('dettol', ...lines)).toBe(false);
    expect(matchesRegexField('volini')).toBe(false);
    // nothing typed: every return stays
    expect(matchesRegexField('', ...lines)).toBe(true);
    expect(matchesRegexField('')).toBe(true);
  });
});
