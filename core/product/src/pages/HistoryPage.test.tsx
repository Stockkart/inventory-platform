/** @vitest-environment jsdom */
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, render, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { invoiceHistory } from '../lib/tableSell';
import { HistoryPage } from './HistoryPage';

const api = vi.hoisted(() => ({ search: vi.fn(), getAll: vi.fn() }));
vi.mock('@inventory-platform/product/api', async (original) => ({
  ...(await original<typeof import('@inventory-platform/product/api')>()),
  purchasesApi: api,
}));
vi.mock('./VendorInvoicesPage', () => ({ VendorInvoicesPage: () => null }));
vi.mock('@inventory-platform/routing', async (original) => ({
  ...(await original<typeof import('@inventory-platform/routing')>()),
  usePageGuide: () => undefined,
}));
vi.mock('@inventory-platform/session', () => {
  const store = (state: unknown) =>
    Object.assign((pick: (s: unknown) => unknown) => pick(state), {
      subscribe: vi.fn(),
      getState: () => state,
    });
  return {
    useNotify: { error: vi.fn(), success: vi.fn() },
    useAuthStore: store({ user: { shopId: 's1' } }),
    useShopCapabilitiesStore: store({ fetchCapabilities: vi.fn(), byShopId: {} }),
  };
});

afterEach(cleanup);

it('opens on the one invoice a link names', async () => {
  api.search.mockResolvedValue({ purchases: [], total: 0, totalPages: 1 });
  const { to, state } = invoiceHistory('INV/26.7');
  render(
    <MemoryRouter initialEntries={[{ pathname: to, state }]}>
      <HistoryPage />
    </MemoryRouter>,
  );
  // Escaped: the search reads the number as a pattern.
  await waitFor(() =>
    expect(api.search).toHaveBeenCalledWith(expect.objectContaining({ invoiceNo: 'INV/26\\.7' })),
  );
  expect(api.getAll).not.toHaveBeenCalled();
});
