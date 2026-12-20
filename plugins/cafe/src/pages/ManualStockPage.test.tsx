/** @vitest-environment jsdom */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { ManualStockPage } from './ManualStockPage';

/**
 * Smoke test of the ingredient list the phone sees: search bar, one card per lot and the
 * pagination bar, all from one fixture. Only the HTTP module, session store and the product
 * package (card layout, detail drawer) are stubbed; the page, card and ui-kit are real.
 */
const getAll = vi.fn();

vi.mock('@inventory-platform/product/api', () => ({
  inventoryApi: { getAll: (...a: unknown[]) => getAll(...a), search: vi.fn(), getById: vi.fn() },
  cartApi: { add: vi.fn() },
  resolveInventoryDocumentId: (item: { id?: string }) => item.id,
}));
vi.mock('@inventory-platform/product/types', () => ({
  inventorySellableRef: (id: string) => id,
}));
vi.mock('@inventory-platform/product', () => ({
  CARD_SURFACE_IDS: { cafeIngredientSearch: 'cafe-ingredient-search' },
  useSurfaceCardLayout: () => ({ layoutFor: () => ({}) }),
  CardLayoutBody: () => null,
  InventoryAlertDetails: () => null,
}));
vi.mock('@inventory-platform/session', () => ({
  useNotify: { success: vi.fn(), error: vi.fn() },
  useAuthStore: () => ({ user: { shopId: 's1' } }),
  useShopAccessStore: (select: (s: { byShopId: Record<string, unknown> }) => unknown) =>
    select({ byShopId: {} }),
  useVerticalSchemaStore: (select: (s: { fetchShopSchema: unknown }) => unknown) =>
    select({ fetchShopSchema: async () => ({ verticalId: 'cafe' }) }),
}));

beforeEach(() => {
  getAll.mockResolvedValue({
    data: [
      { id: 'a', name: 'Milk', currentCount: 5 },
      { id: 'b', name: 'Sugar', currentCount: 9 },
    ],
    page: { page: 0, totalPages: 3, totalItems: 25 },
  });
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('ManualStockPage', () => {
  it('renders the search bar, an ingredient card per lot and the pagination bar', async () => {
    render(
      <MemoryRouter>
        <ManualStockPage />
      </MemoryRouter>,
    );

    expect(screen.getByPlaceholderText('Name or barcode')).toBeTruthy();
    expect(await screen.findByRole('heading', { name: 'Milk' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Sugar' })).toBeTruthy();
    expect(screen.getAllByRole('button', { name: 'View Details' })).toHaveLength(2);
    await waitFor(() =>
      expect(
        screen.getByRole('navigation', { name: 'Ingredient search results pages' }),
      ).toBeTruthy(),
    );
  });
});
