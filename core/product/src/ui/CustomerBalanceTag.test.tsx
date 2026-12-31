/** @vitest-environment jsdom */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { ApiError, apiClient } from '@inventory-platform/api-client';
import { CustomerBalanceTag } from './CustomerBalanceTag';

const access = vi.hoisted(() => ({ analytics: true }));

vi.mock('@inventory-platform/session', () => ({
  useAuthStore: (pick: (s: unknown) => unknown) =>
    pick({ user: { shopId: 'shop-1', role: 'CASHIER' } }),
  useShopAccessStore: (pick: (s: unknown) => unknown) => pick({ byShopId: {} }),
}));
vi.mock('@inventory-platform/shell', () => ({ canAccessDashboardPath: () => access.analytics }));

const bills = [
  { purchaseId: 'p1', soldAt: '2026-12-13T06:00:00Z', invoiceNo: 'INV-00014', grandTotal: 126 },
  { purchaseId: 'p2', soldAt: '2026-10-03T06:00:00Z', invoiceNo: 'INV-00009', grandTotal: 80 },
];

let balance: () => Promise<unknown>;
const get = vi.spyOn(apiClient, 'get');

function answer(status: string, amount: number) {
  balance = () => Promise.resolve({ success: true, data: { customerId: 'c1', status, amount } });
}

beforeEach(() => {
  get.mockReset();
  get.mockImplementation(((url: string) =>
    url === '/credit/customers/c1/balance'
      ? balance()
      : Promise.resolve({
          success: true,
          data: { purchases: bills, page: 1, limit: 3, total: 2, totalPages: 1 },
        })) as typeof apiClient.get);
});
afterEach(cleanup);

function show(props: { cafe?: boolean; analytics?: boolean; oldBalance?: boolean } = {}) {
  access.analytics = props.analytics ?? true;
  const router = createMemoryRouter(
    [
      {
        path: '/',
        element: (
          <CustomerBalanceTag
            customerId="c1"
            customerName="FAHAD ALI"
            showPurchases={props.cafe ?? false}
            oldBalance={props.oldBalance}
          />
        ),
      },
      { path: '/dashboard/analytics', element: null },
    ],
    { initialEntries: ['/'] },
  );
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
  return router;
}

describe('CustomerBalanceTag', () => {
  it('says what the customer owes, and opens the balance only in a normal shop', async () => {
    answer('DUE', 1250);
    show();
    fireEvent.click(await screen.findByRole('button', { name: 'Due ₹1,250.00' }));
    expect(screen.getByRole('dialog', { name: 'FAHAD ALI' })).toBeTruthy();
    expect(screen.getByText('Open balance')).toBeTruthy();
    expect(screen.queryByText('Last purchases')).toBeNull();
    expect(get).toHaveBeenCalledTimes(1);
  });

  it('calls it "Old balance", in a neutral colour, on a cafe table (cafe-dine-in-ux C6)', async () => {
    answer('DUE', 360);
    show({ cafe: true, oldBalance: true });
    const tag = await screen.findByRole('button', { name: 'Old balance ₹360.00' });
    expect(screen.queryByText(/^Due/)).toBeNull();
    expect(tag.innerHTML).not.toMatch(/danger/i);
    fireEvent.click(tag);
    expect(await screen.findByText('Open balance')).toBeTruthy();
  });

  it('says what the shop owes as an advance', async () => {
    answer('ADVANCE', 40);
    show();
    expect(await screen.findByRole('button', { name: 'Advance ₹40.00' })).toBeTruthy();
  });

  it('shows nothing in a normal shop when nothing is due', async () => {
    answer('CLEAR', 0);
    show();
    await vi.waitFor(() => expect(get).toHaveBeenCalled());
    await Promise.resolve();
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('shows nothing when the plan has no credit balances', async () => {
    balance = () =>
      Promise.reject(new ApiError('locked', { status: 402, code: 'FEATURE_NOT_IN_PLAN' }));
    show();
    await vi.waitFor(() => expect(get).toHaveBeenCalled());
    await Promise.resolve();
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('says so when the balance fails to load', async () => {
    balance = () => Promise.reject(new Error('down'));
    show();
    fireEvent.click(await screen.findByRole('button', { name: 'Balance not loaded' }));
    answer('DUE', 5);
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByRole('button', { name: 'Due ₹5.00' })).toBeTruthy();
  });

  it('lists the last 3 bills in cafe and links to the full record', async () => {
    answer('CLEAR', 0);
    const router = show({ cafe: true });
    fireEvent.click(await screen.findByRole('button', { name: 'Past purchases' }));
    expect(await screen.findByText('INV-00014')).toBeTruthy();
    expect(screen.getByText('₹126.00')).toBeTruthy();
    expect(get).toHaveBeenLastCalledWith('/purchases/search', {
      customerId: 'c1',
      page: '1',
      limit: '3',
    });
    fireEvent.click(screen.getByRole('button', { name: 'See more' }));
    await vi.waitFor(() =>
      expect(router.state.location.pathname + router.state.location.search).toBe(
        '/dashboard/analytics?tab=customers&customerId=c1',
      ),
    );
  });

  it('hides See more from a login that cannot open analytics', async () => {
    answer('DUE', 10);
    show({ cafe: true, analytics: false });
    fireEvent.click(await screen.findByRole('button', { name: 'Due ₹10.00' }));
    expect(await screen.findByText('INV-00009')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'See more' })).toBeNull();
  });
});
