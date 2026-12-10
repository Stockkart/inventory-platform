/** @vitest-environment jsdom */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { RestockPage } from './RestockPage';
import type {
  PurchaseSuggestionItem,
  PurchaseSuggestionsResponse,
} from '../model/purchaseSuggestions.types';

const api = vi.hoisted(() => ({ get: vi.fn() }));
vi.mock('../api/purchaseSuggestions.api', () => ({ purchaseSuggestionsApi: api }));
const notify = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
/** What the session store holds. `shop` is empty, as it is after some sign-in paths. */
const SIGNED_IN = {
  shop: null,
  user: {
    shopId: 's1',
    shops: [
      { shopId: 's0', shopName: 'Another Shop' },
      { shopId: 's1', shopName: 'City Care Pharmacy' },
    ],
  },
};
const session = vi.hoisted(() => ({
  state: {} as unknown,
  /** Shop capabilities by shop id; empty until the shell has loaded them. */
  capabilities: {} as Record<string, { sellSurface: string }>,
}));
vi.mock('@inventory-platform/session', () => ({
  useNotify: notify,
  useAuthStore: (select: (state: unknown) => unknown) => select(session.state),
  useShopCapabilitiesStore: (select: (state: unknown) => unknown) =>
    select({ byShopId: session.capabilities }),
}));
const printer = vi.hoisted(() => ({ open: vi.fn() }));
vi.mock('../lib/printRestockOrder', () => ({ openRestockOrderPrintWindow: printer.open }));

function item(overrides: Partial<PurchaseSuggestionItem>): PurchaseSuggestionItem {
  return {
    productId: 'p',
    name: 'Product',
    companyName: 'Maker',
    barcode: null,
    baseUnit: 'PCS',
    baseUnitLabel: 'PIECES',
    packUnit: null,
    packUnitLabel: null,
    packSize: null,
    status: 'LOW',
    soldLast30: 90,
    soldLast90: 270,
    dailySale: 3,
    stock: 6,
    usableStock: 6,
    daysLeft: 2,
    outOfStockDays: 0,
    suggestedQuantity: 102,
    suggestedPacks: null,
    vendorId: null,
    vendorName: null,
    unitCost: null,
    estimatedCost: null,
    trendPercent: null,
    weeklySales: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    lots: [],
    ...overrides,
  };
}

const PARACETAMOL = item({
  productId: 'para',
  name: 'Paracetamol 500mg',
  companyName: 'Cipla',
  baseUnit: 'TBS',
  baseUnitLabel: 'TABLETS',
  packUnit: 'PAC',
  packUnitLabel: 'PACKS',
  packSize: 10,
  soldLast30: 3100,
  dailySale: 101.94,
  stock: 1200,
  usableStock: 1200,
  daysLeft: 11,
  suggestedQuantity: 2470,
  suggestedPacks: 247,
  vendorId: 'v-kt',
  vendorName: 'Karnataka Traders',
  unitCost: 16,
  estimatedCost: 3952,
  trendPercent: 8,
  weeklySales: [700, 700, 650, 700, 720, 700, 690, 710, 700, 720, 730, 760, 800],
  lots: [
    { batchNo: 'B001', quantity: 200, expiryDate: '2030-03-12T00:00:00Z', receivedAt: null },
    { batchNo: null, quantity: 1000, expiryDate: null, receivedAt: null },
  ],
});
const AMOXICILLIN = item({
  productId: 'amox',
  name: 'Amoxicillin 500mg',
  status: 'OUT_OF_STOCK',
  stock: 0,
  usableStock: 0,
  daysLeft: 0,
  outOfStockDays: 14,
  suggestedQuantity: 1080,
  vendorId: 'v-mw',
  vendorName: 'Mumbai Wholesale',
  unitCost: 6,
  estimatedCost: 6480,
});
const SYRUP = item({
  productId: 'syrup',
  name: 'Cough Syrup',
  baseUnit: 'BTL',
  baseUnitLabel: 'BOTTLES',
  stock: 60,
  usableStock: 21,
  daysLeft: 10,
  suggestedQuantity: 51,
});
const ELECTRAL = item({
  productId: 'new',
  name: 'Electral Sachet',
  status: 'TOO_NEW',
  suggestedQuantity: null,
});

function response(coverDays: number, items: PurchaseSuggestionItem[]): PurchaseSuggestionsResponse {
  const toBuy = items.filter((row) => row.status !== 'TOO_NEW');
  return {
    coverDays,
    safetyDays: Math.max(2, Math.ceil(coverDays / 5)),
    lookbackDays: 90,
    counts: {
      toBuy: toBuy.length,
      outOfStock: toBuy.filter((row) => row.status === 'OUT_OF_STOCK').length,
      tooNew: items.length - toBuy.length,
    },
    items,
  };
}

function mount() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <RestockPage />
    </QueryClientProvider>,
  );
}

/** The list row of a product, found by its name. */
async function row(name: string): Promise<HTMLElement> {
  const cell = await screen.findByText(name);
  const found = cell.closest('[role="row"]');
  if (!(found instanceof HTMLElement)) throw new Error(`no row for ${name}`);
  return found;
}

beforeEach(() => {
  session.state = SIGNED_IN;
  session.capabilities = {};
  window.localStorage.clear();
  notify.success.mockReset();
  notify.error.mockReset();
  printer.open.mockReset();
  api.get
    .mockReset()
    .mockImplementation(async (days: number) =>
      response(days, [AMOXICILLIN, PARACETAMOL, SYRUP, ELECTRAL]),
    );
});

afterEach(() => {
  // vitest runs with `globals: false` here, so RTL registers no cleanup of its own.
  cleanup();
});

describe('RestockPage', () => {
  it('asks for 30 days first and lists what to buy, in packs where the product has them', async () => {
    mount();

    const paracetamol = await row('Paracetamol 500mg');
    expect(api.get).toHaveBeenCalledWith(30);
    expect(paracetamol.textContent).toContain('Cipla');
    expect(paracetamol.textContent).toContain('10.2 packs a day');
    expect(paracetamol.textContent).toContain('120 packs');
    expect(paracetamol.textContent).toContain('11 days');
    expect(paracetamol.textContent).toContain('247 packs');
    expect(paracetamol.textContent).toContain('2,470 tablets');
  });

  it('says out of stock, and warns about stock that will expire before it sells', async () => {
    mount();

    expect((await row('Amoxicillin 500mg')).textContent).toContain('Out of stock');
    expect((await row('Cough Syrup')).textContent).toContain('39 bottles will expire unsold');
  });

  it('keeps new products off the buying list and shows them, without a quantity, on their own tab', async () => {
    mount();
    await row('Paracetamol 500mg');
    expect(screen.queryByText('Electral Sachet')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: /New products/ }));

    const electral = await row('Electral Sachet');
    expect(electral.textContent).toContain('Not enough sales yet');
    expect(screen.queryByText('Paracetamol 500mg')).toBeNull();
  });

  it('shows how many products each tab holds', async () => {
    mount();
    await row('Paracetamol 500mg');

    expect(screen.getByRole('button', { name: 'To buy · 3' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Out of stock · 1' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'New products · 1' })).toBeTruthy();
  });

  it('loads the list again when the period changes, and says what the quantities cover', async () => {
    mount();
    await row('Paracetamol 500mg');
    expect(screen.getByText(/cover 30 days of sales plus 6 extra days/)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: '7 days' }));

    await waitFor(() => expect(api.get).toHaveBeenCalledWith(7));
    expect(await screen.findByText(/cover 7 days of sales plus 2 extra days/)).toBeTruthy();
  });

  it('offers 7, 15, 30 and 60 days, with 30 chosen', async () => {
    mount();
    await row('Paracetamol 500mg');

    for (const days of [7, 15, 30, 60]) {
      expect(screen.getByRole('button', { name: `${days} days` })).toBeTruthy();
    }
    expect(screen.getByRole('button', { name: '30 days' }).getAttribute('aria-pressed')).toBe(
      'true',
    );
    expect(screen.queryByRole('textbox', { name: 'Number of days' })).toBeNull();
  });

  it('takes a typed number of days and loads the list for it', async () => {
    mount();
    await row('Paracetamol 500mg');

    fireEvent.click(screen.getByRole('button', { name: 'Custom' }));
    const box = screen.getByRole('textbox', { name: 'Number of days' }) as HTMLInputElement;
    // Opens on the period already on screen, so choosing Custom alone reloads nothing.
    expect(box.value).toBe('30');
    expect(api.get).toHaveBeenCalledTimes(1);

    fireEvent.change(box, { target: { value: '45' } });

    await waitFor(() => expect(api.get).toHaveBeenCalledWith(45));
    expect(await screen.findByText(/cover 45 days of sales/)).toBeTruthy();
  });

  it('asks once for a typed period, not once per keystroke', async () => {
    mount();
    await row('Paracetamol 500mg');
    fireEvent.click(screen.getByRole('button', { name: 'Custom' }));
    const box = screen.getByRole('textbox', { name: 'Number of days' });

    fireEvent.change(box, { target: { value: '4' } });
    fireEvent.change(box, { target: { value: '45' } });

    await waitFor(() => expect(api.get).toHaveBeenCalledWith(45));
    expect(api.get).not.toHaveBeenCalledWith(4);
  });

  it('refuses a period outside 1 to 90 days and keeps the list it had', async () => {
    mount();
    await row('Paracetamol 500mg');
    fireEvent.click(screen.getByRole('button', { name: 'Custom' }));
    const box = screen.getByRole('textbox', { name: 'Number of days' });

    for (const text of ['120', '0', '', 'abc']) {
      fireEvent.change(box, { target: { value: text } });
      expect(screen.getByText('Enter a number of days from 1 to 90.')).toBeTruthy();
    }
    // Longer than the delay a valid number waits before it is applied.
    await new Promise((resolve) => setTimeout(resolve, 600));

    expect(api.get).toHaveBeenCalledTimes(1);
    expect(screen.getByText('Paracetamol 500mg')).toBeTruthy();
    expect(screen.getByText(/cover 30 days of sales/)).toBeTruthy();
  });

  it('goes back to a quick choice from Custom', async () => {
    mount();
    await row('Paracetamol 500mg');
    fireEvent.click(screen.getByRole('button', { name: 'Custom' }));

    fireEvent.click(screen.getByRole('button', { name: '60 days' }));

    await waitFor(() => expect(api.get).toHaveBeenCalledWith(60));
    expect(screen.queryByRole('textbox', { name: 'Number of days' })).toBeNull();
  });

  it('groups the list by vendor, most urgent vendor first, with each order value', async () => {
    mount();
    await row('Paracetamol 500mg');

    const headings = screen.getAllByRole('rowheader').map((cell) => cell.textContent);
    expect(headings).toEqual([
      'Mumbai Wholesale1 product · About ₹6,480',
      'Karnataka Traders1 product · About ₹3,952',
      'No vendor1 product',
    ]);
    expect((await row('Paracetamol 500mg')).textContent).toContain('₹3,952');
  });

  it('sums the whole buying list up in four numbers', async () => {
    mount();
    await row('Paracetamol 500mg');

    const tiles = within(screen.getByRole('list', { name: 'Summary' }))
      .getAllByRole('listitem')
      .map((tile) => tile.textContent);
    expect(tiles).toEqual([
      'To buy3products',
      'Out of stock1still selling',
      'Order value₹10,432plus 1 with no known cost',
      'Vendors2to order from',
    ]);
  });

  it('shows how far the stock reaches and whether the product is selling faster', async () => {
    mount();

    const paracetamol = await row('Paracetamol 500mg');
    expect(paracetamol.textContent).toContain('11 days of 36');
    expect(within(paracetamol).getByLabelText('8% faster than the 30 days before')).toBeTruthy();
    // No arrow where there is nothing to compare.
    expect((await row('Cough Syrup')).textContent).not.toMatch(/[▲▼]/);
  });

  it('opens a product to show its weekly sales, the sum behind the number and its lots', async () => {
    mount();
    await row('Paracetamol 500mg');
    expect(screen.queryByText('How this number is worked out')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Paracetamol 500mg: show details' }));

    expect(
      screen.getByRole('img', { name: /^Weekly sales, oldest first: 70 packs, .* 80 packs$/ }),
    ).toBeTruthy();
    const steps = screen.getByText('How this number is worked out').parentElement as HTMLElement;
    expect(steps.textContent).toContain('Sells 101.9 tablets a day');
    expect(steps.textContent).toContain(
      '30 days plus 6 extra is 36 days. That needs 3,670 tablets.',
    );
    expect(steps.textContent).toContain('On the shelf and able to sell: 1,200 tablets.');
    expect(steps.textContent).toContain(
      'To buy: 2,470 tablets, which is 247 packs in whole packs.',
    );
    const lots = screen.getByText('Stock on the shelf').parentElement as HTMLElement;
    expect(lots.textContent).toContain('Batch B00120 packsExpires 12 Mar 2030');
    expect(lots.textContent).toContain('No batch number100 packsNo expiry');

    fireEvent.click(screen.getByRole('button', { name: 'Paracetamol 500mg: hide details' }));
    expect(screen.queryByText('How this number is worked out')).toBeNull();
  });

  it('explains why a new product has no number when it is opened', async () => {
    mount();
    await row('Paracetamol 500mg');
    fireEvent.click(screen.getByRole('button', { name: /New products/ }));

    fireEvent.click(await screen.findByRole('button', { name: 'Electral Sachet: show details' }));

    expect(screen.getByText(/Not enough sales yet for a number/)).toBeTruthy();
    expect(screen.getByText('No sales in this time.')).toBeTruthy();
    expect(screen.getByText('Nothing in stock.')).toBeTruthy();
  });

  it('says how long a product was out of stock', async () => {
    mount();

    expect((await row('Amoxicillin 500mg')).textContent).toContain('Out of stock 14 of 90 days');
    expect((await row('Paracetamol 500mg')).textContent).not.toContain('of 90 days');
  });

  it('shows one vendor when one is picked', async () => {
    mount();
    await row('Paracetamol 500mg');

    fireEvent.click(screen.getByRole('button', { name: /^Vendor/ }));
    fireEvent.click(screen.getByRole('option', { name: /Karnataka Traders/ }));

    expect(screen.getByText('Paracetamol 500mg')).toBeTruthy();
    expect(screen.queryByText('Amoxicillin 500mg')).toBeNull();
    expect(screen.queryByText('Cough Syrup')).toBeNull();
    expect(screen.getAllByRole('rowheader').map((cell) => cell.textContent)).toEqual([
      'Karnataka Traders1 product · About ₹3,952',
    ]);
  });

  it("prints a vendor's order with quantities and no prices", async () => {
    mount();
    await row('Paracetamol 500mg');

    fireEvent.click(screen.getByRole('button', { name: 'Print order for Karnataka Traders' }));

    expect(printer.open).toHaveBeenCalledTimes(1);
    const order = printer.open.mock.calls[0][0];
    expect(order.shopName).toBe('City Care Pharmacy');
    expect(order.vendorName).toBe('Karnataka Traders');
    expect(order.lines).toEqual([
      {
        name: 'Paracetamol 500mg',
        companyName: 'Cipla',
        quantity: '247 packs',
        baseQuantity: '2,470 tablets',
      },
    ]);
    expect(JSON.stringify(order)).not.toContain('3952');
  });

  it("copies a vendor's order as text", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    mount();
    await row('Paracetamol 500mg');

    fireEvent.click(screen.getByRole('button', { name: 'Copy order for Mumbai Wholesale' }));

    await waitFor(() => expect(notify.success).toHaveBeenCalled());
    expect(writeText).toHaveBeenCalledWith(
      'Order for Mumbai Wholesale\nFrom City Care Pharmacy\n\n1. Amoxicillin 500mg (Maker) - 1,080 pieces',
    );
  });

  it('names the shop from this browser when the session no longer holds it', async () => {
    window.localStorage.setItem('shopName', 'City Care Pharmacy');
    session.state = { shop: null, user: { shopId: 's1' } };
    mount();
    await row('Paracetamol 500mg');

    fireEvent.click(screen.getByRole('button', { name: 'Print order for Karnataka Traders' }));

    expect(printer.open.mock.calls[0][0].shopName).toBe('City Care Pharmacy');
  });

  it('tells a menu-based shop that only items sold straight from stock are covered', async () => {
    session.capabilities = { s1: { sellSurface: 'MENU_LIST' } };
    mount();
    await row('Paracetamol 500mg');

    expect(screen.getByText(/Menu dishes and their ingredients are not covered/)).toBeTruthy();
    expect(screen.queryByText(/what is in stock now\.$/)).toBeNull();
  });

  it('says nothing about dishes to a shop that sells products', async () => {
    session.capabilities = { s1: { sellSurface: 'SKU_SCAN' } };
    mount();
    await row('Paracetamol 500mg');

    expect(screen.queryByText(/Menu dishes/)).toBeNull();
    expect(screen.getByText(/what is in stock now\.$/)).toBeTruthy();
  });

  it('lists new products plainly, with no vendor headings or order buttons', async () => {
    mount();
    await row('Paracetamol 500mg');

    fireEvent.click(screen.getByRole('button', { name: /New products/ }));

    await row('Electral Sachet');
    expect(screen.queryAllByRole('rowheader')).toHaveLength(0);
    expect(screen.queryByRole('button', { name: /^Print order/ })).toBeNull();
  });

  it('filters the list as the user types', async () => {
    mount();
    await row('Paracetamol 500mg');

    fireEvent.change(screen.getByRole('searchbox', { name: 'Search products' }), {
      target: { value: 'amox' },
    });

    expect(screen.getByText('Amoxicillin 500mg')).toBeTruthy();
    expect(screen.queryByText('Paracetamol 500mg')).toBeNull();

    fireEvent.change(screen.getByRole('searchbox', { name: 'Search products' }), {
      target: { value: 'nothing like this' },
    });
    expect(screen.getByText('No products match your search')).toBeTruthy();
  });

  it('says so when there is nothing to buy', async () => {
    api.get.mockResolvedValue(response(30, []));
    mount();

    expect(await screen.findByText('Nothing to buy right now')).toBeTruthy();
  });

  it('tells the user when the server sent only the most urgent rows', async () => {
    api.get.mockResolvedValue({
      ...response(30, [AMOXICILLIN, PARACETAMOL]),
      counts: { toBuy: 640, outOfStock: 1, tooNew: 0 },
    });
    mount();

    const list = await screen.findByRole('table', { name: 'Products to buy' });
    // the header, two vendor headings and two products
    expect(within(list).getAllByRole('row')).toHaveLength(5);
    expect(screen.getByText(/638 more products also need buying/)).toBeTruthy();
  });

  it('shows an error instead of an empty list when the request fails', async () => {
    api.get.mockRejectedValue(new Error('boom'));
    mount();

    expect(await screen.findByText(/Could not load the list/)).toBeTruthy();
  });
});
