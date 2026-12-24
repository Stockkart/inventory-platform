import { describe, expect, it, vi } from 'vitest';
import { countSheetQueryOptions } from './stock';

vi.mock('../api/cafe-stock.api', () => ({ cafeStockApi: { sheet: vi.fn() } }));

describe('countSheetQueryOptions', () => {
  it('reloads the sheet every 15 s while the page is visible, never from cache', () => {
    expect(countSheetQueryOptions.refetchInterval).toBe(15_000);
    expect(countSheetQueryOptions.refetchIntervalInBackground).toBe(false);
    expect(countSheetQueryOptions.staleTime).toBe(0);
  });
});
