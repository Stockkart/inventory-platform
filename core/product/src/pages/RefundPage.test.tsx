/** @vitest-environment jsdom */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ReactNode } from 'react';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { RefundPage } from './RefundPage';

// jsdom here has no localStorage and the api client reads it on import.
vi.hoisted(() => {
  const store: Record<string, string> = {};
  globalThis.localStorage = {
    getItem: (k: string) => store[k] ?? null,
    setItem: (k: string, v: string) => void (store[k] = v),
    removeItem: (k: string) => void delete store[k],
  } as Storage;
});
const layout = vi.hoisted(() => ({ value: 'grid' as 'grid' | 'cards' }));
vi.mock('@inventory-platform/ui-kit', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@inventory-platform/ui-kit')>();
  return {
    ...actual,
    useEntryLayout: () => layout.value,
    StickyActionBar: ({ children }: { children: ReactNode }) => (
      <actual.Box data-testid="refund-sticky-bar">{children}</actual.Box>
    ),
  };
});
const refunds = vi.hoisted(() => ({ searchPurchases: vi.fn(), create: vi.fn() }));
vi.mock('@inventory-platform/product/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@inventory-platform/product/api')>()),
  refundsApi: refunds,
}));
vi.mock('@inventory-platform/session', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@inventory-platform/session')>()),
  useNotify: { error: vi.fn(), success: vi.fn(), info: vi.fn() },
}));
vi.mock('@inventory-platform/routing', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@inventory-platform/routing')>()),
  usePageGuide: vi.fn(),
  useCapabilityFeatureGuard: () => ({ enabled: true, loading: false }),
}));
// Only the helpers the page reads; the real ui barrel pulls in the whole api layer.
vi.mock('../ui', () => ({
  PaymentMethodSplit: () => null,
  PrintCreditNoteModal: () => null,
  RefundHistoryList: () => null,
  emptyPaymentSplit: () => ({ cashAmount: 0, onlineAmount: 0, creditAmount: 0 }),
  formatPaymentMethod: (m: string | null) => m ?? 'Not specified',
  isCreditMethod: () => false,
  roundMoney: (n: number) => Math.round(n * 100) / 100,
  validatePaymentSplit: () => ({ ok: true }),
}));

const sale = {
  purchaseId: 'p1',
  invoiceNo: 'INV-1',
  customerName: 'Asha',
  grandTotal: 300,
  soldAt: '2026-12-01T10:00:00Z',
  items: [
    {
      name: 'Paracetamol',
      quantity: 5,
      maximumRetailPrice: 60,
      priceToRetail: 50,
      totalAmount: 250,
      cgst: 2.5,
      sgst: 2.5,
    },
  ],
};

async function openSale() {
  refunds.searchPurchases.mockResolvedValue({ purchases: [sale], totalPages: 1, total: 1 });
  const view = render(
    <MemoryRouter>
      <RefundPage />
    </MemoryRouter>,
  );
  fireEvent.click(await screen.findByRole('button', { name: 'Select invoice INV-1' }));
  await screen.findByText('Select items to return');
  return view;
}

beforeEach(() => {
  layout.value = 'grid';
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('RefundPage return-detail table', () => {
  it('labels every cell with its column header', async () => {
    const { container } = await openSale();
    const labels = Array.from(container.querySelectorAll('tbody td')).map((td) =>
      td.getAttribute('data-label'),
    );
    const headers = Array.from(container.querySelectorAll('thead th')).map((th) => th.textContent);
    expect(labels).toEqual(headers);
  });

  it('keeps the quantity stepper and the estimate numbers', async () => {
    await openSale();
    fireEvent.click(screen.getByLabelText('Increase return qty for Paracetamol'));
    fireEvent.click(screen.getByLabelText('Increase return qty for Paracetamol'));
    expect(screen.getByLabelText('Return quantity for Paracetamol')).toHaveValue(2);
    // 2 x selling price 50, the same figure in the grid cell and the summary bar.
    expect(await screen.findAllByText('₹100.00')).toHaveLength(2);
  });

  it('keeps Process return in the page on grid, in the sticky bar on cards', async () => {
    await openSale();
    expect(screen.queryByTestId('refund-sticky-bar')).toBeNull();
    expect(screen.getAllByRole('button', { name: 'Process return' })).toHaveLength(1);
    cleanup();

    layout.value = 'cards';
    await openSale();
    const bar = await waitFor(() => screen.getByTestId('refund-sticky-bar'));
    expect(bar.querySelector('button')?.textContent).toBe('Process return');
    expect(screen.getAllByRole('button', { name: 'Process return' })).toHaveLength(1);
  });

  it('returnScreenListsExtrasUnderTheDish', async () => {
    refunds.searchPurchases.mockResolvedValue({
      purchases: [
        {
          ...sale,
          items: [
            {
              ...sale.items[0],
              name: 'Margherita',
              sellableRef: 'menu:p@~crust=thin~top=paneer',
              extras: [
                { groupId: 'crust', optionId: 'thin', name: 'Thin crust', price: 0 },
                { groupId: 'top', optionId: 'paneer', name: 'Paneer', price: 40 },
              ],
            },
          ],
        },
      ],
      totalPages: 1,
      total: 1,
    });
    render(
      <MemoryRouter>
        <RefundPage />
      </MemoryRouter>,
    );
    fireEvent.click(await screen.findByRole('button', { name: 'Select invoice INV-1' }));
    await screen.findByText('Select items to return');
    expect(screen.getByText('Margherita')).toBeTruthy();
    expect(screen.getByText('Thin crust, Paneer')).toBeTruthy();
  });
});
