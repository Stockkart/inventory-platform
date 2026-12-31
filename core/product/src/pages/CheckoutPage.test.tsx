/** @vitest-environment jsdom */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ReactNode } from 'react';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useNotify, useShopAccessStore } from '@inventory-platform/session';
import { usePageShortcuts } from '@inventory-platform/shell';
import { Button, Input, Text } from '@inventory-platform/ui-kit';
import { tableCheckoutHref, tableSellHref } from '../lib/tableSell';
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
const cart = vi.hoisted(() => ({ get: vi.fn(), updateStatus: vi.fn() }));
vi.mock('../api/cart.api', () => ({ cartApi: cart }));
const http = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@inventory-platform/api-client', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@inventory-platform/api-client')>()),
  apiClient: http,
}));
const shop = vi.hoisted(() => ({ sellSurface: 'MENU_LIST', features: ['CAFE_QR_ORDERING'] }));
vi.mock('@inventory-platform/plan', () => ({
  planKeys: { shopEntitlements: (shopId: string) => ['plan', 'shop-entitlements', shopId] },
  plansApi: {
    getShopEntitlements: vi.fn(async () => ({ enforcement: 'ENFORCE', features: shop.features })),
  },
}));
vi.mock('@inventory-platform/session', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@inventory-platform/session')>()),
  useNotify: { error: vi.fn(), success: vi.fn(), info: vi.fn() },
  useAuthStore: (select: (s: unknown) => unknown) => select({ user: { shopId: 's1' } }),
  useShopCapabilitiesStore: (select: (s: unknown) => unknown) =>
    select({ fetchCapabilities: async () => ({ sellSurface: shop.sellSurface }), byShopId: {} }),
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
  // Two buttons stand in for the tender chips: Cash takes the whole bill, Online none of it.
  PaymentMethodSplit: ({
    total,
    onChange,
  }: {
    total: number;
    onChange: (v: { method: string; split: Record<string, number> }) => void;
  }) => (
    <>
      <Button
        onClick={() =>
          onChange({
            method: 'CASH',
            split: { cashAmount: total, onlineAmount: 0, creditAmount: 0 },
          })
        }
      >
        Pick cash
      </Button>
      <Button
        onClick={() =>
          onChange({
            method: 'ONLINE',
            split: { cashAmount: 0, onlineAmount: total, creditAmount: 0 },
          })
        }
      >
        Pick online
      </Button>
    </>
  ),
  CashReceivedField: ({
    cashDue,
    value,
    onChange,
  }: {
    cashDue: number;
    value: string;
    onChange: (v: string) => void;
  }) => (
    <Input
      aria-label={`Customer paid, cash due ${cashDue}`}
      value={value}
      onChange={(e) => onChange(e.target.value)}
    />
  ),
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

function App() {
  const { pathname, search } = useLocation();
  return (
    <>
      <Text data-testid="address">{pathname + search}</Text>
      {pathname === '/dashboard/checkout' ? <CheckoutPage /> : null}
    </>
  );
}
function renderPage(address = '/dashboard/checkout?purchaseId=p1') {
  return render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <MemoryRouter initialEntries={[address]}>
        <App />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}
const address = () => screen.getByTestId('address').textContent;

const headerLabels = (container: HTMLElement) =>
  Array.from(container.querySelectorAll('thead th')).map((th) => th.textContent);

const cellLabels = (container: HTMLElement) =>
  Array.from(container.querySelectorAll('tbody td')).map((td) => td.getAttribute('data-label'));

beforeEach(() => {
  http.get.mockResolvedValue({ data: { tables: [], cooking: [] } });
  layout.value = 'grid';
  shop.sellSurface = 'MENU_LIST';
  shop.features = ['CAFE_QR_ORDERING'];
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
    expect(cellLabels(container)).toEqual(headerLabels(container));
  });

  it('lists the extras of a dish under its name', async () => {
    const withExtras = bill('REGULAR');
    cart.get.mockResolvedValue({
      ...withExtras,
      items: [
        { ...withExtras.items[0], extras: [{ name: 'Extra butter' }, { name: 'Extra egg' }] },
      ],
    });
    renderPage();
    const extras = await screen.findByText('Extra butter, Extra egg');
    expect(extras.closest('td')?.textContent).toContain('Paracetamol');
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

describe('CheckoutPage customer paid', () => {
  it('shows the box only for a tender with cash, outside the auto-focus area', async () => {
    cart.get.mockResolvedValue(bill('REGULAR'));
    const { container } = renderPage();
    await screen.findByText('Paracetamol');
    expect(screen.queryByLabelText(/Customer paid/)).toBeNull();

    fireEvent.click(screen.getByText('Pick online'));
    expect(screen.queryByLabelText(/Customer paid/)).toBeNull();

    fireEvent.click(screen.getByText('Pick cash'));
    const box = screen.getByLabelText('Customer paid, cash due 105');
    // pickTender focuses the first input inside [data-payment-split]; this one must not be it,
    // or "1" then Enter would land in a box that swallows Enter.
    expect(container.querySelector('[data-payment-split]')?.contains(box)).toBe(false);
  });

  it('sends what was handed over with the sale', async () => {
    cart.get.mockResolvedValue(bill('REGULAR'));
    cart.updateStatus.mockResolvedValue({ purchaseId: 'p1', status: 'COMPLETED' });
    renderPage();
    await screen.findByText('Paracetamol');
    fireEvent.click(screen.getByText('Pick cash'));
    fireEvent.change(screen.getByLabelText('Customer paid, cash due 105'), {
      target: { value: '1,550' },
    });
    fireEvent.click(screen.getByText('Complete sale'));
    await waitFor(() => expect(cart.updateStatus).toHaveBeenCalled());
    expect(cart.updateStatus).toHaveBeenCalledWith(
      expect.objectContaining({ status: 'COMPLETED', cashAmount: 105, cashReceived: 1550 }),
    );
  });

  it('will not complete the sale while Customer paid is not an amount', async () => {
    cart.get.mockResolvedValue(bill('REGULAR'));
    renderPage();
    await screen.findByText('Paracetamol');
    fireEvent.click(screen.getByText('Pick cash'));
    fireEvent.change(screen.getByLabelText('Customer paid, cash due 105'), {
      target: { value: '15o0' },
    });
    const complete = screen.getByText('Complete sale').closest('button') as HTMLButtonElement;
    expect(complete.disabled).toBe(true);
    fireEvent.change(screen.getByLabelText('Customer paid, cash due 105'), {
      target: { value: '' },
    });
    expect(complete.disabled).toBe(false);
  });

  it('says what is wrong with Customer paid when F10 is pressed', async () => {
    cart.get.mockResolvedValue(bill('REGULAR'));
    renderPage();
    await screen.findByText('Paracetamol');
    fireEvent.click(screen.getByText('Pick cash'));
    fireEvent.change(screen.getByLabelText('Customer paid, cash due 105'), {
      target: { value: '15o0' },
    });
    const shortcuts = vi.mocked(usePageShortcuts).mock.calls.at(-1)?.[0] ?? [];
    shortcuts.find((s) => s.id === 'checkout.complete')?.run();
    expect(useNotify.error).toHaveBeenCalledWith('Enter the amount as a number, like 1500');
    expect(cart.updateStatus).not.toHaveBeenCalled();
  });

  it('sends no cashReceived for an exact cash sale', async () => {
    cart.get.mockResolvedValue(bill('REGULAR'));
    cart.updateStatus.mockResolvedValue({ purchaseId: 'p1', status: 'COMPLETED' });
    renderPage();
    await screen.findByText('Paracetamol');
    fireEvent.click(screen.getByText('Pick cash'));
    fireEvent.click(screen.getByText('Complete sale'));
    await waitFor(() => expect(cart.updateStatus).toHaveBeenCalled());
    expect(cart.updateStatus.mock.calls[0][0]).not.toHaveProperty('cashReceived');
  });

  it('clears a typed amount when the tender changes', async () => {
    cart.get.mockResolvedValue(bill('REGULAR'));
    renderPage();
    await screen.findByText('Paracetamol');
    fireEvent.click(screen.getByText('Pick cash'));
    fireEvent.change(screen.getByLabelText('Customer paid, cash due 105'), {
      target: { value: '500' },
    });
    fireEvent.click(screen.getByText('Pick online'));
    fireEvent.click(screen.getByText('Pick cash'));
    expect((screen.getByLabelText('Customer paid, cash due 105') as HTMLInputElement).value).toBe(
      '',
    );
  });

  it(
    'tells the cashier how much to hand back once the sale is done',
    { timeout: 10000 },
    async () => {
      cart.get.mockResolvedValue(bill('REGULAR'));
      cart.updateStatus.mockResolvedValue({
        purchaseId: 'p1',
        status: 'COMPLETED',
        cashReceived: 150,
        changeReturned: 45,
      });
      renderPage();
      await screen.findByText('Paracetamol');
      fireEvent.click(screen.getByText('Pick cash'));
      fireEvent.change(screen.getByLabelText('Customer paid, cash due 105'), {
        target: { value: '150' },
      });
      fireEvent.click(screen.getByText('Complete sale'));
      expect(await screen.findByText('Hand back ₹45.00')).toBeTruthy();
      // and it stays on the completed bill after the dialog is gone
      // (the dialog closes by itself after 3 seconds)
      expect(await screen.findByText('Amount Refund', {}, { timeout: 5000 })).toBeTruthy();
      expect(screen.getByText('Customer Paid')).toBeTruthy();
    },
  );
});

describe('CheckoutPage for a cafe table', () => {
  const T1 = { tableId: 't1', tableName: 'T1', multiple: true };
  const DINE_IN = '/dashboard/cafe-orders';

  it('backReturnsToTheSameTableBill', async () => {
    cart.get.mockResolvedValue(bill('REGULAR'));
    cart.updateStatus.mockResolvedValue({});
    renderPage(tableCheckoutHref(T1, 'p1'));
    fireEvent.click(await screen.findByText('Back to table'));
    await waitFor(() => expect(address()).toBe(tableSellHref(T1, 'p1')));
    expect(cart.updateStatus).toHaveBeenCalledWith(
      expect.objectContaining({ purchaseId: 'p1', status: 'CREATED' }),
    );
  });

  it('aTableCheckoutNeverShowsAnotherBill', async () => {
    cart.get.mockImplementation(async (id?: string) => {
      if (id) throw Object.assign(new Error('Quotation not found'), { status: 404 });
      return { ...bill('REGULAR'), purchaseId: 'other' };
    });
    renderPage(tableCheckoutHref(T1, 'p1'));
    await waitFor(() => expect(address()).toBe(DINE_IN));
    expect(cart.get.mock.calls).toEqual([['p1']]);
    expect(useNotify.error).toHaveBeenCalledWith('T1: this bill was closed.');
  });

  it('says why when the bill could not be read', async () => {
    cart.get.mockRejectedValue(new Error('Network error'));
    renderPage(tableCheckoutHref(T1, 'p1'));
    await waitFor(() => expect(address()).toBe(DINE_IN));
    expect(useNotify.error).toHaveBeenCalledWith('T1: could not load the bill. Network error');
  });

  it('opens a bill that is not being paid in its Sell', async () => {
    cart.get.mockResolvedValue({ ...bill('REGULAR'), status: 'CREATED' });
    renderPage(tableCheckoutHref(T1, 'p1'));
    await waitFor(() => expect(address()).toBe(tableSellHref(T1, 'p1')));
    expect(cart.get).toHaveBeenCalledTimes(1);
  });

  it('goes to Dine In once paid, without reopening the bill', async () => {
    cart.get.mockResolvedValue({ ...bill('REGULAR'), status: 'COMPLETED' });
    renderPage(tableCheckoutHref(T1, 'p1'));
    fireEvent.click(await screen.findByText('Back to Dine In'));
    await waitFor(() => expect(address()).toBe(DINE_IN));
    expect(cart.updateStatus).not.toHaveBeenCalled();
  });
});

describe('CheckoutPage asking whether the food is served', () => {
  const T1 = { tableId: 't1', tableName: 'T1', multiple: true };
  const QUESTION = 'Has all the food been served?';
  const delivered = () => http.post.mock.calls.map(([url]) => url);
  const sessions = [
    { groupId: 'other', purchaseId: 'p2' },
    { groupId: 'g1', purchaseId: 'p1' },
  ];
  const food = [
    { id: 'counter', groupId: 'g1', tableBillPaid: true },
    { id: 'phone', groupId: 'g1' },
    { id: 'neighbour', groupId: 'other' },
  ];
  const pay = async (cooking: unknown[]) => {
    cart.get.mockResolvedValue(bill('REGULAR'));
    http.get.mockImplementation(async (url: string) => ({
      data: url.endsWith('/board') ? { tables: [{ sessions }] } : { cooking },
    }));
    renderPage(tableCheckoutHref(T1, 'p1'));
    fireEvent.click(await screen.findByText('Pick cash'));
    await waitFor(() => expect(http.get).toHaveBeenCalledTimes(1));
    fireEvent.click(screen.getByRole('button', { name: /Complete sale/ }));
  };
  /** Pays, and closes the success message the question waits behind. */
  const paid = async (cooking: unknown[]) => {
    await pay(cooking);
    await screen.findByText('Order Successful!');
    fireEvent.keyDown(document, { key: 'Escape' });
  };
  beforeEach(() => {
    cart.updateStatus.mockResolvedValue({ purchaseId: 'p1', status: 'COMPLETED' });
    http.post.mockResolvedValue({ data: null });
  });

  it("marks only this party's food, after the payment, the table bill's last", async () => {
    await paid(food);
    expect(await screen.findByText(QUESTION)).toBeTruthy();
    expect(cart.updateStatus).toHaveBeenCalledTimes(1);
    expect(http.post).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Yes, all served' }));
    await waitFor(() => expect(screen.queryByText(QUESTION)).toBeNull());
    expect(delivered()).toEqual([
      '/cafe/table-orders/phone/delivered',
      '/cafe/table-orders/counter/delivered',
    ]);
    expect(useNotify.success).toHaveBeenCalledWith('T1 is free.');
  });

  it('changes nothing on Not yet', async () => {
    await paid(food);
    fireEvent.click(await screen.findByRole('button', { name: 'Not yet' }));
    expect(screen.queryByText(QUESTION)).toBeNull();
    expect(http.post).not.toHaveBeenCalled();
  });

  it('keeps the payment and says so when marking fails', async () => {
    http.post.mockRejectedValue(new Error('offline'));
    await paid(food);
    fireEvent.click(await screen.findByRole('button', { name: 'Yes, all served' }));
    await waitFor(() =>
      expect(useNotify.error).toHaveBeenCalledWith(expect.stringContaining('payment is saved')),
    );
    expect(await screen.findByText('Back to Dine In')).toBeTruthy();
    expect(cart.updateStatus).toHaveBeenCalledTimes(1);
  });

  it('is asked even when the table was still being read as the payment went through', async () => {
    let boardRead: (answer: unknown) => void = () => undefined;
    cart.get.mockResolvedValue(bill('REGULAR'));
    http.get.mockImplementation((url: string) =>
      url.endsWith('/board')
        ? new Promise((resolve) => (boardRead = resolve))
        : Promise.resolve({ data: { cooking: food } }),
    );
    renderPage(tableCheckoutHref(T1, 'p1'));
    fireEvent.click(await screen.findByText('Pick cash'));
    fireEvent.click(screen.getByRole('button', { name: /Complete sale/ }));
    await screen.findByText('Order Successful!');
    boardRead({ data: { tables: [{ sessions }] } });
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(await screen.findByText(QUESTION)).toBeTruthy();
  });

  it('is not asked when the payment fails', async () => {
    cart.updateStatus.mockRejectedValue(new Error('declined'));
    await pay(food);
    await waitFor(() => expect(useNotify.error).toHaveBeenCalledWith('declined'));
    expect(screen.queryByText(QUESTION)).toBeNull();
    expect(http.get).toHaveBeenCalledTimes(1);
  });

  it('is not asked when this party has nothing in Cooking', async () => {
    await paid([food[2]]);
    await waitFor(() => expect(http.get).toHaveBeenCalledTimes(2));
    expect(await screen.findByText('Back to Dine In')).toBeTruthy();
    expect(screen.queryByText(QUESTION)).toBeNull();
  });

  it('reads no table for an ordinary bill', async () => {
    cart.get.mockResolvedValue(bill('REGULAR'));
    renderPage();
    await screen.findByText('Paracetamol');
    expect(http.get).not.toHaveBeenCalled();
  });
});

describe('CheckoutPage with nothing left to collect', () => {
  it('completes a prepaid zero bill without asking for a tender', async () => {
    cart.get.mockResolvedValue({
      ...bill('REGULAR'),
      grandTotal: 0,
      prepaidAmount: 150,
      amountToCollect: 0,
      amountToReturn: 150,
    });
    cart.updateStatus.mockResolvedValue({ purchaseId: 'p1', status: 'COMPLETED' });
    renderPage();
    const complete = await screen.findByRole('button', { name: /Complete sale/ });
    expect(screen.queryByText('Pick cash')).toBeNull();
    fireEvent.click(complete);
    await waitFor(() =>
      expect(cart.updateStatus).toHaveBeenCalledWith(
        expect.objectContaining({ status: 'COMPLETED', paymentMethod: 'CASH', cashAmount: 0 }),
      ),
    );
  });
});

describe('CheckoutPage without a table', () => {
  const latest = async () => {
    cart.get.mockImplementation(async (id?: string) => {
      if (id) throw new Error('Quotation not found');
      return bill('REGULAR');
    });
    renderPage();
    await screen.findByText('Paracetamol');
    return cart.get.mock.calls.at(-1);
  };

  it('aPlainCheckoutSkipsTableBillsWithTheFeature', async () => {
    expect(await latest()).toEqual([undefined, { excludeTableBills: true }]);
  });

  it('still finds them once the plan lacks the feature', async () => {
    shop.features = [];
    expect(await latest()).toEqual([undefined, { excludeTableBills: false }]);
  });

  it('asks as before in a shop that is not a cafe', async () => {
    shop.sellSurface = 'SKU_SCAN';
    expect(await latest()).toEqual([undefined, { excludeTableBills: false }]);
  });
});

describe('CheckoutPage title and profit (cafe-dine-in-ux D1, D2)', () => {
  const T1 = { tableId: 't1', tableName: 'T1', multiple: true };
  const withProfit = (invoiceNo: string | null) => ({
    ...bill('REGULAR'),
    invoiceNo,
    totalCost: 60,
    revenueAfterTax: 100,
    totalProfit: 40,
    marginPercent: 40,
  });
  const PROFIT_ROWS = ['Total Cost:', 'Revenue (after tax):', 'Profit:', 'Margin:'];
  const signInAs = (role: string | null, owner = false) =>
    useShopAccessStore.setState({
      byShopId: role ? ({ s1: { role, owner } } as never) : {},
    });
  afterEach(() => signInAs(null));

  it('never titles a bill "Invoice #null"', async () => {
    cart.get.mockResolvedValue(withProfit(null));
    renderPage(tableCheckoutHref(T1, 'p1'));
    await screen.findByText('Paracetamol');
    expect(screen.getByText('Bill')).toBeTruthy();
    expect(screen.queryByText(/#null/)).toBeNull();
  });

  it('keeps the invoice number in the title when the bill has one', async () => {
    cart.get.mockResolvedValue(withProfit('A12'));
    renderPage();
    await screen.findByText('Paracetamol');
    expect(screen.getByText('Invoice #A12')).toBeTruthy();
  });

  it.each([
    ['a cashier', 'CASHIER', false],
    ['a login whose role is not known yet', null, false],
  ])('hides cost and profit on a table bill from %s', async (_who, role, owner) => {
    signInAs(role, owner);
    cart.get.mockResolvedValue(withProfit(null));
    renderPage(tableCheckoutHref(T1, 'p1'));
    await screen.findByText('Paracetamol');
    expect(screen.getByText('Grand Total:')).toBeTruthy();
    for (const row of PROFIT_ROWS) expect(screen.queryByText(row)).toBeNull();
  });

  it.each([
    ['the owner', 'OWNER', true],
    ['an owner by relationship', 'CASHIER', true],
    ['an admin', 'ADMIN', false],
    ['a manager', 'MANAGER', false],
  ])('shows cost and profit on a table bill to %s', async (_who, role, owner) => {
    signInAs(role, owner);
    cart.get.mockResolvedValue(withProfit(null));
    renderPage(tableCheckoutHref(T1, 'p1'));
    await screen.findByText('Paracetamol');
    for (const row of PROFIT_ROWS) expect(screen.getByText(row)).toBeTruthy();
  });

  it('shows them to a cashier on a checkout without a table, as before', async () => {
    signInAs('CASHIER');
    cart.get.mockResolvedValue(withProfit('A12'));
    renderPage();
    await screen.findByText('Paracetamol');
    for (const row of PROFIT_ROWS) expect(screen.getByText(row)).toBeTruthy();
  });
});
