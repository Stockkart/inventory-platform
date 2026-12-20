/** @vitest-environment jsdom */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ReactNode } from 'react';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { CheckoutPage } from './CheckoutPage';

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
      <actual.Box data-testid="checkout-sticky-bar">{children}</actual.Box>
    ),
  };
});
const cart = vi.hoisted(() => ({ get: vi.fn() }));
vi.mock('../api/cart.api', () => ({ cartApi: cart }));
vi.mock('@inventory-platform/session', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@inventory-platform/session')>()),
  useNotify: { error: vi.fn(), success: vi.fn(), info: vi.fn() },
  useAuthStore: (select: (s: unknown) => unknown) => select({ user: { shopId: 's1' } }),
  useShopCapabilitiesStore: (select: (s: unknown) => unknown) =>
    select({ fetchCapabilities: vi.fn(), byShopId: {} }),
}));
vi.mock('@inventory-platform/routing', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@inventory-platform/routing')>()),
  usePageGuide: vi.fn(),
  useResolvedSellPath: () => '/dashboard/scan-sell',
}));
vi.mock('@inventory-platform/shell', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@inventory-platform/shell')>()),
  usePageShortcuts: vi.fn(),
}));
// Only the helpers the page reads; the real ui barrel pulls in the whole api layer.
vi.mock('../ui', () => ({
  PAYMENT_METHODS: ['CASH', 'ONLINE', 'CREDIT'],
  PaymentMethodSplit: () => null,
  SaleChargesFields: () => null,
  PrintInvoiceModal: () => null,
  defaultPaymentSplit: () => ({ cashAmount: 0, onlineAmount: 0, creditAmount: 0 }),
  emptyPaymentSplit: () => ({ cashAmount: 0, onlineAmount: 0, creditAmount: 0 }),
  formatPaymentMethod: (m: string | null) => m ?? 'Not specified',
  formatPaymentSplit: () => '',
  isCreditMethod: () => false,
  roundMoney: (n: number) => Math.round(n * 100) / 100,
  validatePaymentSplit: () => ({ ok: true }),
}));

function bill(billingMode: 'REGULAR' | 'BASIC') {
  return {
    purchaseId: 'p1',
    status: 'PENDING',
    billingMode,
    documentType: 'INVOICE',
    subTotal: 100,
    taxTotal: 5,
    grandTotal: 105,
    items: [
      {
        name: 'Paracetamol',
        quantity: 2,
        maximumRetailPrice: 60,
        priceToRetail: 50,
        totalAmount: 105,
        cgst: 2.5,
        sgst: 2.5,
        saleAdditionalDiscount: null,
      },
    ],
  };
}

function renderPage() {
  return render(
    <MemoryRouter initialEntries={['/dashboard/checkout?purchaseId=p1']}>
      <CheckoutPage />
    </MemoryRouter>,
  );
}

const cellLabels = (container: HTMLElement) =>
  [...container.querySelectorAll('tbody td')].map((td) => td.getAttribute('data-label'));

beforeEach(() => {
  layout.value = 'grid';
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('CheckoutPage lines table', () => {
  it('labels every cell, with CGST/SGST only in REGULAR mode', async () => {
    cart.get.mockResolvedValue(bill('REGULAR'));
    const { container } = renderPage();
    await screen.findByText('Paracetamol');
    expect(cellLabels(container)).toEqual([
      'Product Name',
      'Quantity',
      'MRP',
      'Selling Price',
      'Discount',
      'Additional Discount',
      'Scheme/Deal',
      'CGST%',
      'SGST%',
      'Total',
    ]);
  });

  it('drops the tax columns in BASIC mode', async () => {
    cart.get.mockResolvedValue(bill('BASIC'));
    const { container } = renderPage();
    await screen.findByText('Paracetamol');
    expect(cellLabels(container)).not.toContain('CGST%');
    expect(cellLabels(container)).toHaveLength(8);
  });

  it('keeps Complete sale in the page on grid, in the sticky bar on cards', async () => {
    cart.get.mockResolvedValue(bill('REGULAR'));
    const grid = renderPage();
    await screen.findByText('Paracetamol');
    expect(grid.container.querySelectorAll('[data-checkout-complete]')).toHaveLength(1);
    expect(screen.queryByTestId('checkout-sticky-bar')).toBeNull();
    cleanup();

    layout.value = 'cards';
    renderPage();
    await waitFor(() => expect(screen.getByTestId('checkout-sticky-bar')).toBeTruthy());
    expect(document.querySelectorAll('[data-checkout-complete]')).toHaveLength(1);
    expect(
      screen.getByTestId('checkout-sticky-bar').querySelector('[data-checkout-complete]'),
    ).not.toBeNull();
  });
});
