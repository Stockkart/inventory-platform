// Feature: responsive layout — the From/To and Min/Max rows wrap on a phone instead of overflowing.
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { SearchField } from '../../model/search.types';
import { emptySearchState } from '../../search/searchState';
import { SearchFilterStrip } from './SearchFilterStrip';

const field = (key: string, label: string, type: 'date' | 'number'): SearchField => ({
  key,
  label,
  group: 'lot',
  source: 'lot',
  type,
  ops: ['between'],
  facet: false,
  sortable: false,
  values: [],
});

function openRange(label: string, input: string) {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <SearchFilterStrip
        fields={[field('expiryDate', 'Expiry', 'date'), field('mrp', 'MRP', 'number')]}
        state={emptySearchState()}
        onChange={vi.fn()}
        pinned={['expiryDate', 'mrp']}
        onPin={vi.fn()}
        onUnpin={vi.fn()}
      />
    </QueryClientProvider>,
  );
  fireEvent.click(screen.getByRole('button', { name: new RegExp(`^${label}`) }));
  return screen.getByLabelText(input);
}

describe('<SearchFilterStrip> range rows', () => {
  it('the date From/To row wraps', () => {
    expect(openRange('Expiry', 'From').closest('[class*="flex-wrap"]')).not.toBeNull();
  });

  it('the number Min/Max row wraps', () => {
    expect(openRange('MRP', 'Min').closest('[class*="flex-wrap"]')).not.toBeNull();
  });
});
