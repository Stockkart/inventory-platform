/** @vitest-environment jsdom */
import { StrictMode } from 'react';
import { createPortal } from 'react-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, useLocation, useNavigate } from 'react-router';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useNotify } from '@inventory-platform/session';
import { usePageShortcuts } from '@inventory-platform/shell';
import { Button, Input, Text } from '@inventory-platform/ui-kit';
import { tablePageHref, type TableContext } from '../lib/tableSell';
import type { SellActionTable } from '@inventory-platform/routing';
import type { AddToCartDto, CreateQuotationDto } from '../model/types';
import { ScanSellPage, TableSellScreen } from './ScanSellPage';

/** Sell for a table as a page of its own: the table rides in the page's address. */
const tableSellHref = (table: TableContext, purchaseId?: string) =>
  tablePageHref('/dashboard/menu-sell', table, purchaseId);

// jsdom here has no localStorage and the api client reads it on import.
vi.hoisted(() => {
  globalThis.localStorage = {
    getItem: () => null,
    setItem: () => undefined,
    removeItem: () => undefined,
  } as unknown as Storage;
});
const cart = vi.hoisted(() => ({
  get: vi.fn(),
  listQuotations: vi.fn(),
  createQuotation: vi.fn(),
  cancelQuotation: vi.fn(),
  add: vi.fn(),
  updateStatus: vi.fn(),
}));
vi.mock('../api/cart.api', () => ({ cartApi: cart }));
const shop = vi.hoisted(() => ({ sellSurface: 'MENU_LIST', features: ['CAFE_QR_ORDERING'] }));
vi.mock('@inventory-platform/plan', () => ({
  planKeys: { shopEntitlements: (shopId: string) => ['plan', 'shop-entitlements', shopId] },
  plansApi: {
    getShopEntitlements: async () => ({ enforcement: 'ENFORCE', features: shop.features }),
  },
}));
vi.mock('../api/sell-catalog.api', () => ({
  sellCatalogApi: { get: vi.fn(async () => ({ sections: [] })) },
}));
vi.mock('@inventory-platform/session', async (importOriginal) => {
  const auth = { user: { shopId: 's1' } };
  const capabilities = {
    fetchCapabilities: async () => ({ sellSurface: shop.sellSurface }),
    byShopId: {},
  };
  const access = { byShopId: {} };
  const schema = { fetchShopSchema: vi.fn(async () => ({ verticalId: 'cafe', shopId: 's1' })) };
  return {
    ...(await importOriginal<typeof import('@inventory-platform/session')>()),
    useNotify: { error: vi.fn(), success: vi.fn(), info: vi.fn() },
    useAuthStore: (select: (s: unknown) => unknown) => select(auth),
    useShopCapabilitiesStore: (select: (s: unknown) => unknown) => select(capabilities),
    useShopAccessStore: (select: (s: unknown) => unknown) => select(access),
    useVerticalSchemaStore: (select: (s: unknown) => unknown) => select(schema),
  };
});
vi.mock('@inventory-platform/shell', () => ({
  usePageGuide: vi.fn(),
  usePageShortcuts: vi.fn(),
  PageKeyStrip: () => null,
}));
vi.mock('../cardLayout/useSurfaceCardLayout', () => ({
  useSurfaceCardLayout: () => ({ layoutFor: () => ({}) }),
}));
vi.mock('../ui', () => ({
  useCustomerProductHistory: () => ({ data: undefined, loading: false }),
  CustomerProductHistoryHint: () => null,
  shouldShowCustomerHistorySubrow: () => false,
  PrintInvoiceModal: () => null,
  PendingCustomerSellFlow: () => null,
  SaleChargesFields: () => null,
}));
vi.mock('../ui/CustomerBalanceTag', () => ({ CustomerBalanceTag: () => null }));
vi.mock('../ui/CafeSellCatalogPanel', () => ({
  CafeSellCatalogPanel: ({
    onAddMenuItem,
    onAddDirectStock,
  }: {
    onAddMenuItem: (item: unknown) => void;
    onAddDirectStock: (item: unknown) => void;
  }) => (
    <>
      <Button
        onClick={() =>
          onAddDirectStock({ id: 'lot1', name: 'Lassi', priceToRetail: 20, currentCount: 50 })
        }
      >
        Add Lassi
      </Button>
      <Button onClick={() => onAddMenuItem({ id: 'tea', name: 'Tea' })}>Add Tea</Button>
      <Button onClick={() => onAddMenuItem({ id: 'bun', name: 'Bun' })}>Add Bun</Button>
    </>
  ),
}));
vi.mock('../ui/CustomerSearchPanel', () => ({
  CustomerSearchPanel: ({
    walkInName,
    onWalkInNameChange,
    onSelect,
  }: {
    walkInName: string;
    onWalkInNameChange: (v: string) => void;
    onSelect: (customer: unknown) => void;
  }) => (
    <>
      <Input
        aria-label="Guest name"
        value={walkInName}
        onChange={(e) => onWalkInNameChange(e.target.value)}
      />
      <Button onClick={() => onSelect({ customerId: 'c2', name: 'Priya', phone: '9000000002' })}>
        Pick Priya
      </Button>
    </>
  ),
}));
vi.mock('@inventory-platform/routing', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@inventory-platform/routing')>()),
  VerticalSellActions: ({
    flushSaves,
    onSent,
    table,
  }: {
    flushSaves?: () => Promise<boolean>;
    onSent?: () => void;
    table?: SellActionTable;
  }) => {
    // The cafe's sell action, as the page sees it: it takes the main button's send and pay.
    slot.table = table;
    if (table) table.controls.current = { send: slot.send, pay: slot.pay };
    return (
      <>
        <Button onClick={() => void flushSaves?.().then((ok) => flushed.push(ok))}>Flush</Button>
        <Button onClick={() => onSent?.()}>Ticket sent</Button>
        {table?.optionsHost ? createPortal(<Text>Take away tick</Text>, table.optionsHost) : null}
      </>
    );
  },
}));
const flushed: boolean[] = [];
const slot = vi.hoisted(() => ({
  table: undefined as SellActionTable | undefined,
  send: vi.fn(),
  pay: vi.fn(),
}));

/** The server: one bill per id, changed only by the requests the page sends. */
interface Bill {
  purchaseId: string;
  status: string;
  customerId: string;
  customerName?: string;
  customerPhone?: string;
  /** A stock line has no menuItemId. */
  items: (Omit<ReturnType<typeof line>, 'menuItemId'> & {
    menuItemId?: string;
    lineRef?: string;
    kotSentQuantity?: number;
  })[];
  grandTotal?: number;
}
let bills: Record<string, Bill>;

function bill(purchaseId: string, patch: Partial<Bill> = {}): Bill {
  return { purchaseId, status: 'CREATED', customerId: 'general', items: [], ...patch };
}
const line = (id: string, quantity = 1) => ({
  sellableRef: `menu:${id}`,
  menuItemId: id,
  name: id,
  quantity,
  priceToRetail: 10,
  maximumRetailPrice: 10,
  totalAmount: 10,
});
const answer = (b: Bill) => structuredClone({ subTotal: 0, taxTotal: 0, grandTotal: 0, ...b });
/** A line the kitchen already has. */
const sent = (id: string, quantity = 1) => ({ ...line(id, quantity), kotSentQuantity: quantity });

function applyAdd(request: AddToCartDto) {
  const target = bills[request.purchaseId ?? ''];
  if (!target || target.status !== 'CREATED') {
    throw Object.assign(new Error(`Cannot modify quotation in status ${target?.status}`), {
      status: 400,
    });
  }
  for (const item of request.items) {
    const id = (item.sellableRef ?? '').replace('menu:', '');
    const old = target.items.find((i) => i.menuItemId === id);
    if (old) old.quantity += item.quantity ?? 0;
    else target.items.push(line(id, item.quantity));
  }
  if (request.customerPartyType) target.customerName = request.customerName;
  return answer(target);
}

beforeEach(() => {
  sessionStorage.clear();
  bills = {};
  shop.sellSurface = 'MENU_LIST';
  shop.features = ['CAFE_QR_ORDERING'];
  flushed.length = 0;
  slot.table = undefined;
  let next = 0;
  cart.get.mockImplementation(async (id?: string) => {
    const found = id ? bills[id] : undefined;
    if (!found) throw Object.assign(new Error('Quotation not found'), { status: 404 });
    if (!['CREATED', 'PENDING'].includes(found.status)) {
      const message = `An unexpected error occurred while getting cart: Quotation is not open (status: ${found.status})`;
      throw Object.assign(new Error(message), { status: 500 });
    }
    return answer(found);
  });
  cart.createQuotation.mockImplementation(async (request: CreateQuotationDto) => {
    const made = bill(`new${++next}`, { customerName: request.customerName });
    bills[made.purchaseId] = made;
    return answer(made);
  });
  cart.add.mockImplementation(async (request: AddToCartDto) => applyAdd(request));
  cart.listQuotations.mockResolvedValue({ quotations: [] });
  cart.updateStatus.mockResolvedValue({});
  cart.cancelQuotation.mockResolvedValue(undefined);
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.resetAllMocks();
});

const T1 = { tableId: 't1', tableName: 'T1', multiple: true };
const T2 = { tableId: 't2', tableName: 'T2', multiple: true };

let go: ReturnType<typeof useNavigate>;
function App() {
  const location = useLocation();
  go = useNavigate();
  return (
    <>
      <Text data-testid="address">{location.pathname + location.search}</Text>
      {location.pathname === '/dashboard/menu-sell' ? <ScanSellPage /> : null}
    </>
  );
}
async function open(address: string) {
  render(
    // As the app does: strict mode runs state updaters twice, which must not add an item twice.
    <StrictMode>
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter initialEntries={[address]}>
          <App />
        </MemoryRouter>
      </QueryClientProvider>
    </StrictMode>,
  );
  await screen.findByRole('button', { name: 'Add Tea' });
}
const address = () => screen.getByTestId('address').textContent;
const press = (name: string) => fireEvent.click(screen.getByRole('button', { name }));
/** An action of the table header's "⋯" menu (cafe-dine-in-ux C4). */
function pressInMenu(name: string) {
  press('More for T1');
  fireEvent.click(screen.getByRole('menuitem', { name }));
}
const settle = () => act(async () => new Promise<void>((r) => setTimeout(r, 5)));
/** Types a guest name, opening the customer section when it is closed. */
function typeGuest(name: string) {
  if (!screen.queryByLabelText('Guest name')) {
    fireEvent.click(screen.getByRole('button', { name: /^Customer/ }));
  }
  fireEvent.change(screen.getByLabelText('Guest name'), { target: { value: name } });
}
function hold<T>(mock: { mockImplementationOnce: (f: (r: T) => Promise<unknown>) => unknown }) {
  let release!: () => void;
  let fail!: (e: Error) => void;
  mock.mockImplementationOnce(
    (request) =>
      new Promise((resolve, reject) => {
        release = () => {
          try {
            resolve(applyAdd(request as AddToCartDto));
          } catch (e) {
            reject(e as Error);
          }
        };
        fail = reject;
      }),
  );
  return { release: () => release(), fail: (e: Error) => fail(e) };
}

describe('Sell for a cafe table', () => {
  it('makes no bill on opening and reads no other bill', async () => {
    await open(tableSellHref(T1));
    expect(screen.getByRole('heading', { name: 'T1' })).toBeInTheDocument();
    expect(cart.createQuotation).not.toHaveBeenCalled();
    expect(cart.get).not.toHaveBeenCalled();
    expect(cart.listQuotations).not.toHaveBeenCalled();
    press('Dine In');
    await waitFor(() => expect(address()).toBe('/dashboard/cafe-orders'));
    expect(cart.createQuotation).not.toHaveBeenCalled();
  });

  it('opens the bill with the first item and the typed customer, and keeps it in the address', async () => {
    await open(tableSellHref(T1));
    typeGuest('Rahul');
    press('Add Tea');
    press('Add Bun');
    await waitFor(() => expect(bills.new1?.items).toHaveLength(2));
    expect(cart.createQuotation).toHaveBeenCalledTimes(1);
    expect(cart.createQuotation.mock.calls[0][0]).toMatchObject({
      cafeTableId: 't1',
      customerName: 'Rahul',
    });
    await settle();
    expect(address()).toBe(tableSellHref(T1, 'new1'));
    expect(cart.get).not.toHaveBeenCalled();
  });

  it('sells on the bill the table already has, with its items and its customer', async () => {
    bills.shared = bill('shared', { customerName: 'Priya', items: [line('cake', 2)] });
    cart.createQuotation.mockResolvedValue(answer(bills.shared));
    await open(tableSellHref({ ...T1, multiple: false }));
    typeGuest('Rahul');
    press('Add Tea');
    await screen.findByText('cake');
    await waitFor(() => expect(bills.shared.items).toHaveLength(2));
    await settle();
    press('Dine In');
    await waitFor(() => expect(address()).toBe('/dashboard/cafe-orders'));
    expect(bills.shared.customerName).toBe('Priya');
    expect(useNotify.info).toHaveBeenCalledWith('This bill is for Priya, not Rahul.');
  });

  it('says so when the bill is for another customer of the same name', async () => {
    bills.shared = bill('shared', {
      customerId: 'c1',
      customerName: 'Priya',
      customerPhone: '9000000001',
      items: [line('cake')],
    });
    cart.createQuotation.mockResolvedValue(answer(bills.shared));
    await open(tableSellHref(T1));
    fireEvent.click(screen.getByRole('button', { name: /^Customer/ }));
    press('Pick Priya');
    press('Add Tea');
    await settle();
    expect(useNotify.info).toHaveBeenCalledWith(
      'This bill is for another customer: Priya, 9000000001.',
    );
  });

  it('gives the typed customer to an existing bill that has none', async () => {
    bills.shared = bill('shared', { items: [line('cake')] });
    cart.createQuotation.mockResolvedValue(answer(bills.shared));
    await open(tableSellHref(T1));
    typeGuest('Rahul');
    press('Add Tea');
    await settle();
    press('Dine In');
    await waitFor(() => expect(address()).toBe('/dashboard/cafe-orders'));
    expect(bills.shared.customerName).toBe('Rahul');
  });

  it('adds nothing to a bill whose payment has started', async () => {
    bills.paying = bill('paying', { status: 'PENDING', items: [line('cake')] });
    cart.createQuotation.mockResolvedValue(answer(bills.paying));
    await open(tableSellHref(T1));
    press('Add Tea');
    await screen.findByText(/Payment has started on this bill/);
    expect(cart.add).not.toHaveBeenCalled();
  });

  it('saves a customer typed while an item is being saved', async () => {
    bills.p1 = bill('p1', { items: [line('cake')] });
    await open(tableSellHref(T1, 'p1'));
    const item = hold<AddToCartDto>(cart.add);
    press('Add Tea');
    typeGuest('Rahul');
    press('Flush');
    await settle();
    expect(flushed).toEqual([]);
    await act(async () => item.release());
    await waitFor(() => expect(flushed).toEqual([true]));
    expect(bills.p1.customerName).toBe('Rahul');
    expect(bills.p1.items).toHaveLength(2);
    expect(screen.getByLabelText<HTMLInputElement>('Guest name').value).toBe('Rahul');
  });

  it('keeps a name typed while an older one is being saved', async () => {
    bills.p1 = bill('p1', { items: [line('cake')] });
    await open(tableSellHref(T1, 'p1'));
    typeGuest('Rah');
    const first = hold<AddToCartDto>(cart.add);
    press('Flush');
    await settle();
    typeGuest('Rahul');
    await act(async () => first.release());
    await settle();
    expect(screen.getByLabelText<HTMLInputElement>('Guest name').value).toBe('Rahul');
    press('Dine In');
    await waitFor(() => expect(address()).toBe('/dashboard/cafe-orders'));
    expect(bills.p1.customerName).toBe('Rahul');
  });

  it('Dine In stays and says why when a save fails, then can be tried again', async () => {
    bills.p1 = bill('p1', { items: [line('cake')] });
    await open(tableSellHref(T1, 'p1'));
    typeGuest('Rahul');
    cart.add.mockRejectedValueOnce(new Error('Network error'));
    press('Dine In');
    expect(await screen.findByText('Network error')).toBeInTheDocument();
    expect(address()).toBe(tableSellHref(T1, 'p1'));
    expect(screen.getByLabelText<HTMLInputElement>('Guest name').value).toBe('Rahul');
    press('Dine In');
    await waitFor(() => expect(address()).toBe('/dashboard/cafe-orders'));
    expect(bills.p1.customerName).toBe('Rahul');
  });

  it('stays when the item still being saved fails, and shows the bill as it is', async () => {
    bills.p1 = bill('p1', { items: [line('cake')] });
    await open(tableSellHref(T1, 'p1'));
    typeGuest('Rahul');
    const item = hold<AddToCartDto>(cart.add);
    press('Add Tea');
    await settle();
    press('Flush');
    bills.p1.items.push(line('coffee'));
    await act(async () => item.fail(new Error('This order changed')));
    await waitFor(() => expect(flushed).toEqual([false]));
    expect(await screen.findByText('coffee')).toBeInTheDocument();
    expect(screen.queryByText('tea')).toBeNull();
  });

  it('Dine In pressed while an item is being saved leaves once it is saved', async () => {
    bills.p1 = bill('p1', { items: [line('cake')] });
    await open(tableSellHref(T1, 'p1'));
    const item = hold<AddToCartDto>(cart.add);
    press('Add Tea');
    await settle();
    expect(screen.getByRole('button', { name: 'Dine In' })).toBeEnabled();
    press('Dine In');
    await settle();
    expect(address()).toBe(tableSellHref(T1, 'p1'));
    expect(screen.getByRole('button', { name: 'Dine In' })).toBeDisabled();
    await act(async () => item.release());
    await waitFor(() => expect(address()).toBe('/dashboard/cafe-orders'));
    expect(bills.p1.items).toHaveLength(2);
  });

  it('Dine In pressed while an item is being saved stays when that save fails', async () => {
    bills.p1 = bill('p1', { items: [line('cake')] });
    await open(tableSellHref(T1, 'p1'));
    const item = hold<AddToCartDto>(cart.add);
    press('Add Tea');
    await settle();
    press('Dine In');
    await act(async () => item.fail(new Error('Network error')));
    expect(await screen.findByText('Network error')).toBeInTheDocument();
    expect(address()).toBe(tableSellHref(T1, 'p1'));
    expect(screen.getByRole('button', { name: 'Dine In' })).toBeEnabled();
  });

  it('clears the cart once, however often its key is pressed', async () => {
    bills.p1 = bill('p1', { items: [line('cake', 2)] });
    await open(tableSellHref(T1, 'p1'));
    const pressClear = () => {
      const shortcuts = vi.mocked(usePageShortcuts).mock.lastCall?.[0] ?? [];
      shortcuts.find((s) => s.id === 'scan-sell.clear')?.run();
    };
    const clear = hold<AddToCartDto>(cart.add);
    await act(async () => pressClear());
    await act(async () => pressClear());
    // On a table the key asks first (cafe-dine-in-ux C4); nothing is removed until then.
    expect(cart.add).not.toHaveBeenCalled();
    press('Clear cart');
    await act(async () => pressClear());
    await act(async () => clear.release());
    await settle();
    expect(cart.add).toHaveBeenCalledTimes(1);
    expect(cart.add.mock.calls[0][0].items).toEqual([{ sellableRef: 'menu:cake', quantity: -2 }]);
  });

  it('asks before losing customer details that have no items', async () => {
    await open(tableSellHref(T1));
    typeGuest('Rahul');
    press('Dine In');
    await screen.findByText('No items added. The customer details will be lost.');
    press('Stay');
    expect(address()).toBe(tableSellHref(T1));
    press('Dine In');
    await screen.findByRole('button', { name: 'Leave' });
    press('Leave');
    await waitFor(() => expect(address()).toBe('/dashboard/cafe-orders'));
    expect(cart.createQuotation).not.toHaveBeenCalled();
  });

  it('saves the customer when the screen is left another way', async () => {
    bills.p1 = bill('p1', { items: [line('cake')] });
    await open(tableSellHref(T1, 'p1'));
    typeGuest('Rahul');
    await act(async () => go('/dashboard'));
    await waitFor(() => expect(bills.p1.customerName).toBe('Rahul'));
  });

  it('is not pulled back to Sell when the first item lands after leaving', async () => {
    let answerCreate!: () => void;
    cart.createQuotation.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          bills.new1 = bill('new1');
          answerCreate = () => resolve(answer(bills.new1));
        }),
    );
    await open(tableSellHref(T1));
    press('Add Tea');
    await act(async () => go('/dashboard'));
    await act(async () => answerCreate());
    await waitFor(() => expect(bills.new1?.items).toHaveLength(1));
    await settle();
    expect(address()).toBe('/dashboard');
  });

  it('never carries one table over to another address', async () => {
    bills.p1 = bill('p1', { items: [line('cake')] });
    await open(tableSellHref(T1, 'p1'));
    typeGuest('Rahul');
    await act(async () => go(tableSellHref(T2)));
    await screen.findByRole('heading', { name: 'T2' });
    press('Add Tea');
    await waitFor(() => expect(bills.new1?.items).toHaveLength(1));
    expect(cart.createQuotation.mock.calls[0][0]).toEqual({
      businessType: 'cafe',
      cafeTableId: 't2',
    });
    expect(bills.p1.items).toHaveLength(1);
    expect(bills.p1.customerName).toBe('Rahul');
  });

  it('does not pull the cashier back when they left while Dine In was saving', async () => {
    bills.p1 = bill('p1');
    await open(tableSellHref(T1, 'p1'));
    const save = hold(cart.add);
    press('Add Tea');
    await settle();
    press('Dine In');
    await act(async () => go('/dashboard/history'));
    save.release();
    await settle();
    expect(bills.p1.items).toHaveLength(1);
    expect(address()).toBe('/dashboard/history');
  });

  it('New bill starts empty, and back returns to the first one', async () => {
    await open(tableSellHref(T1));
    typeGuest('Rahul');
    press('Add Tea');
    await settle();
    pressInMenu('New bill');
    await waitFor(() => expect(address()).toBe(tableSellHref(T1)));
    await screen.findByRole('button', { name: 'Add Bun' });
    expect(screen.queryByText('tea')).toBeNull();
    press('Add Bun');
    await waitFor(() => expect(bills.new2?.items).toHaveLength(1));
    expect(bills.new2.customerName).toBeUndefined();
    await settle();
    await act(async () => go(-1));
    await screen.findByText('tea');
    expect(address()).toBe(tableSellHref(T1, 'new1'));
    press('Add Bun');
    await waitFor(() => expect(bills.new1.items).toHaveLength(2));
    expect(bills.new2.items).toHaveLength(1);
  });

  it('opens the pay sheet only once the bill holds what is on screen', async () => {
    bills.p1 = bill('p1', { items: [sent('cake')], grandTotal: 10 });
    await open(tableSellHref(T1, 'p1'));
    typeGuest('Rahul');
    cart.add.mockRejectedValueOnce(new Error('Network error'));
    press('Pay ₹10');
    await screen.findByText('Network error');
    expect(slot.pay).not.toHaveBeenCalled();
    press('Pay ₹10');
    await waitFor(() => expect(slot.pay).toHaveBeenCalledTimes(1));
    expect(bills.p1.customerName).toBe('Rahul');
    // The sheet makes the payment calls; the page starts none.
    expect(cart.updateStatus).not.toHaveBeenCalled();
    expect(address()).toBe(tableSellHref(T1, 'p1'));
  });

  it('does not open the pay sheet when the screen is left while the bill saves', async () => {
    bills.p1 = bill('p1', { items: [sent('cake')], grandTotal: 10 });
    await open(tableSellHref(T1, 'p1'));
    // Paying saves the just-typed customer first; hold that save.
    const save = hold<AddToCartDto>(cart.add);
    typeGuest('Rahul');
    press('Pay ₹10');
    await act(async () => go('/dashboard'));
    await act(async () => save.release());
    await settle();
    expect(slot.pay).not.toHaveBeenCalled();
    expect(cart.updateStatus).not.toHaveBeenCalled();
    expect(address()).toBe('/dashboard');
  });

  it('closes a sent bill with nothing due at the checkout of this table', async () => {
    bills.p1 = bill('p1', { items: [sent('cake')] });
    await open(tableSellHref(T1, 'p1'));
    typeGuest('Rahul');
    cart.add.mockRejectedValueOnce(new Error('Network error'));
    press('Close bill');
    await screen.findByText('Network error');
    expect(cart.updateStatus).not.toHaveBeenCalled();
    press('Close bill');
    await waitFor(() => expect(address()).toMatch(/^\/dashboard\/checkout\?.*purchaseId=p1/));
    expect(address()).toContain('tableId=t1');
    expect(bills.p1.customerName).toBe('Rahul');
    expect(cart.updateStatus).toHaveBeenCalledWith(
      expect.objectContaining({ purchaseId: 'p1', status: 'PENDING' }),
    );
  });

  it('cancels the bill and goes back without opening another', async () => {
    bills.p1 = bill('p1', { items: [line('cake')] });
    await open(tableSellHref(T1, 'p1'));
    pressInMenu('Cancel bill');
    press('Cancel bill');
    await waitFor(() => expect(address()).toBe('/dashboard/cafe-orders'));
    expect(cart.cancelQuotation).toHaveBeenCalledWith('p1');
    expect(cart.createQuotation).not.toHaveBeenCalled();
    expect(cart.listQuotations).not.toHaveBeenCalled();
  });

  it('says so when the bill was settled elsewhere, opens no other, and still leaves', async () => {
    bills.p1 = bill('p1', { items: [line('cake')] });
    await open(tableSellHref(T1, 'p1'));
    bills.p1.status = 'COMPLETED';
    press('Add Tea');
    await screen.findByText('This bill was closed. Open the table again.');
    press('Add Bun');
    await settle();
    expect(cart.createQuotation).not.toHaveBeenCalled();
    expect(cart.add).toHaveBeenCalledTimes(1);
    press('Dine In');
    await waitFor(() => expect(address()).toBe('/dashboard/cafe-orders'));
  });

  it('writes nothing when the bill could not be read', async () => {
    cart.get.mockRejectedValue(Object.assign(new Error('Network error'), { status: 0 }));
    await open(tableSellHref(T1, 'p1'));
    await screen.findByText(/Could not load this table's bill/);
    press('Add Tea');
    await settle();
    expect(cart.createQuotation).not.toHaveBeenCalled();
    expect(cart.add).not.toHaveBeenCalled();
  });
});

describe('the one main button of a table (cafe-dine-in-ux C1–C5, C9)', () => {
  const button = (name: string) => screen.queryByRole('button', { name });
  const f8 = () =>
    vi
      .mocked(usePageShortcuts)
      .mock.lastCall?.[0]?.find((shortcut) => shortcut.id === 'scan-sell.payment');

  it('is "Add items", disabled, on a free table, then sends the first items', async () => {
    await open(tableSellHref(T1));
    expect(button('Add items')).toBeDisabled();
    expect(f8()?.label).toBe('Add items');
    // The two old buttons are gone, and the header has nothing to offer yet.
    for (const name of ['Process Payment', 'Clear Cart', 'More for T1']) {
      expect(button(name)).toBeNull();
    }
    expect(screen.getByText('Take away tick')).toBeInTheDocument();
    press('Add Tea');
    await waitFor(() => expect(button('Send to kitchen')).toBeEnabled());
    expect(f8()?.label).toBe('Send to kitchen');
    expect(screen.queryByText(/^Sends /)).toBeNull();
    press('Send to kitchen');
    expect(slot.send).toHaveBeenCalledTimes(1);
    expect(slot.pay).not.toHaveBeenCalled();
    expect(cart.updateStatus).not.toHaveBeenCalled();
  });

  it('says how much is new on a bill the kitchen partly has', async () => {
    bills.p1 = bill('p1', { items: [sent('cake'), sent('naan', 4), line('tea')], grandTotal: 60 });
    await open(tableSellHref(T1, 'p1'));
    expect(button('Send to kitchen')).toBeEnabled();
    expect(screen.getByText('Sends 1 new item')).toBeInTheDocument();
  });

  it('pays once everything is sent, and F8 is the same button', async () => {
    bills.p1 = bill('p1', { items: [sent('cake'), sent('naan', 4)], grandTotal: 860 });
    await open(tableSellHref(T1, 'p1'));
    expect(button('Pay ₹860')).toBeEnabled();
    expect(button('Send to kitchen')).toBeNull();
    expect(f8()).toMatchObject({ label: 'Pay ₹860', desktop: 'F8' });
    await act(async () => f8()?.run());
    await waitFor(() => expect(slot.pay).toHaveBeenCalledTimes(1));
    expect(slot.send).not.toHaveBeenCalled();
  });

  it('goes back to the board once the round is sent and printed', async () => {
    bills.p1 = bill('p1', { items: [line('cake')] });
    await open(tableSellHref(T1, 'p1'));
    press('Send to kitchen');
    await act(async () => slot.table?.onDone());
    await waitFor(() => expect(address()).toBe('/dashboard/cafe-orders'));
  });

  it('stays on Sell, on the order, when the ticket was sent but did not print', async () => {
    bills.p1 = bill('p1', { items: [line('cake')] });
    await open(tableSellHref(T1, 'p1'));
    press('Send to kitchen');
    await act(async () => {
      slot.table?.onBusyChange(true);
    });
    expect(button('Sending…')).toBeDisabled();
    // The kitchen has it now; the paper did not come out.
    bills.p1.items[0].kotSentQuantity = 1;
    bills.p1.grandTotal = 10;
    await act(async () => {
      slot.table?.onBusyChange(false);
      slot.table?.onStay();
    });
    press('Ticket sent');
    await waitFor(() => expect(button('Pay ₹10')).toBeEnabled());
    expect(address()).toBe(tableSellHref(T1, 'p1'));
    expect(screen.getByRole('button', { name: /^Order/ })).toHaveAttribute('aria-pressed', 'true');
  });

  it('goes back to the board after a payment, saving nothing to the paid bill', async () => {
    bills.p1 = bill('p1', { items: [sent('cake')], grandTotal: 10 });
    await open(tableSellHref(T1, 'p1'));
    press('Pay ₹10');
    await waitFor(() => expect(slot.pay).toHaveBeenCalledTimes(1));
    bills.p1.status = 'COMPLETED';
    typeGuest('Late name');
    await act(async () => {
      slot.table?.onPaid();
      slot.table?.onDone();
    });
    await waitFor(() => expect(address()).toBe('/dashboard/cafe-orders'));
    await settle();
    expect(cart.add).not.toHaveBeenCalled();
    expect(screen.queryByText('This bill was closed. Open the table again.')).toBeNull();
  });

  it('clears the cart from the menu, only after a confirm', async () => {
    bills.p1 = bill('p1', { items: [line('cake', 2)] });
    await open(tableSellHref(T1, 'p1'));
    pressInMenu('Clear cart');
    expect(screen.getByText('Clear the cart for T1?')).toBeInTheDocument();
    press('Keep items');
    await settle();
    expect(cart.add).not.toHaveBeenCalled();
    pressInMenu('Clear cart');
    press('Clear cart');
    await waitFor(() => expect(bills.p1.items[0].quantity).toBe(0));
    expect(cart.add.mock.calls[0][0].items).toEqual([{ sellableRef: 'menu:cake', quantity: -2 }]);
  });
});

describe('the order panel over the Dine In board (cafe-dine-in-ux Part E)', () => {
  const BOARD = '/dashboard/cafe-orders?tableId=t1';
  const host = {
    onBillOpened: vi.fn(),
    onLeave: vi.fn(),
    onNewBill: vi.fn(),
    onSettled: vi.fn(),
  };
  const esc = () =>
    vi
      .mocked(usePageShortcuts)
      .mock.lastCall?.[0]?.find((shortcut) => shortcut.id === 'scan-sell.scan');
  const searchBox = () => screen.getByPlaceholderText('Filter menu, or search more products…');

  function Board({ purchaseId, shown = true }: { purchaseId: string | null; shown?: boolean }) {
    const location = useLocation();
    return (
      <>
        <Text data-testid="address">{location.pathname + location.search}</Text>
        {shown ? (
          <TableSellScreen table={T1} visit="t1:0" purchaseId={purchaseId} {...host} />
        ) : null}
      </>
    );
  }
  const tree = (purchaseId: string | null, shown = true) => (
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter initialEntries={[BOARD]}>
        <Board purchaseId={purchaseId} shown={shown} />
      </MemoryRouter>
    </QueryClientProvider>
  );
  async function openPanel(purchaseId: string | null = null) {
    const view = render(tree(purchaseId));
    await screen.findByRole('button', { name: 'Add Tea' });
    return view;
  }

  it('is the table screen with the panel header, and its keys are a layer', async () => {
    await openPanel();
    expect(screen.getByRole('heading', { name: 'T1' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Tables' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Close T1' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Dine In' })).toBeNull();
    expect(vi.mocked(usePageShortcuts).mock.lastCall?.[1]).toEqual({ layer: true });
    // A free table has nothing to read: no bill is made or fetched, and no loader shows.
    expect(cart.createQuotation).not.toHaveBeenCalled();
    expect(cart.get).not.toHaveBeenCalled();
    expect(screen.queryByText('Loading…')).toBeNull();
  });

  it('tells the host the new bill instead of changing the address', async () => {
    await openPanel();
    press('Add Tea');
    await waitFor(() => expect(host.onBillOpened).toHaveBeenCalledWith('new1'));
    expect(address()).toBe(BOARD);
    expect(bills.new1.items).toMatchObject([{ menuItemId: 'tea', quantity: 1 }]);
  });

  it('reads the bill its host names', async () => {
    bills.p1 = bill('p1', { items: [sent('cake')], grandTotal: 860 });
    await openPanel('p1');
    await waitFor(() => expect(screen.getByRole('button', { name: 'Pay ₹860' })).toBeEnabled());
    expect(cart.get).toHaveBeenCalledWith('p1');
    expect(cart.createQuotation).not.toHaveBeenCalled();
  });

  it('shows the order as loading rows while the bill is read, with the menu already there', async () => {
    bills.p1 = bill('p1', { items: [sent('cake')] });
    let release!: () => void;
    cart.get.mockImplementationOnce(
      () => new Promise((resolve) => (release = () => resolve(answer(bills.p1)))),
    );
    await openPanel('p1');
    expect(screen.getByRole('status', { name: 'Loading order' })).toBeInTheDocument();
    expect(screen.queryByText(/^0 items?$/)).toBeNull();
    await act(async () => release());
    await waitFor(() => expect(screen.queryByRole('status', { name: 'Loading order' })).toBeNull());
  });

  it('closes by Tables and by the ✕, without leaving the page', async () => {
    await openPanel();
    press('Tables');
    await waitFor(() => expect(host.onLeave).toHaveBeenCalledTimes(1));
    press('Close T1');
    await waitFor(() => expect(host.onLeave).toHaveBeenCalledTimes(2));
    expect(address()).toBe(BOARD);
  });

  it('waits for a save in flight before it closes (E9)', async () => {
    bills.p1 = bill('p1');
    await openPanel('p1');
    const save = hold(cart.add);
    press('Add Tea');
    press('Tables');
    await settle();
    expect(host.onLeave).not.toHaveBeenCalled();
    await act(async () => save.release());
    await waitFor(() => expect(host.onLeave).toHaveBeenCalledTimes(1));
    expect(bills.p1.items).toMatchObject([{ menuItemId: 'tea', quantity: 1 }]);
  });

  it('stays open and says why when that save fails', async () => {
    bills.p1 = bill('p1');
    await openPanel('p1');
    const save = hold(cart.add);
    press('Add Tea');
    press('Tables');
    await settle();
    await act(async () => save.fail(new Error('No connection')));
    await screen.findByText('No connection');
    expect(host.onLeave).not.toHaveBeenCalled();
  });

  it('closes by itself after Send to kitchen and after a payment (E3)', async () => {
    bills.p1 = bill('p1', { items: [line('cake')] });
    await openPanel('p1');
    press('Send to kitchen');
    await act(async () => slot.table?.onDone());
    expect(host.onLeave).toHaveBeenCalledTimes(1);
    await act(async () => {
      slot.table?.onPaid();
      slot.table?.onDone();
    });
    expect(host.onLeave).toHaveBeenCalledTimes(2);
    expect(address()).toBe(BOARD);
  });

  it('Esc clears the search first, then closes the panel (E5)', async () => {
    await openPanel();
    // The key hint says what the next Esc does.
    expect(esc()?.label).toBe('Tables');
    fireEvent.change(searchBox(), { target: { value: 'pan' } });
    await waitFor(() => expect(esc()?.label).toBe('Clear'));
    await act(async () => esc()?.run());
    expect(searchBox()).toHaveValue('');
    expect(host.onLeave).not.toHaveBeenCalled();
    await act(async () => esc()?.run());
    await waitFor(() => expect(host.onLeave).toHaveBeenCalledTimes(1));
  });

  it('Esc closes the open customer block before the panel', async () => {
    await openPanel();
    typeGuest('');
    expect(screen.getByLabelText('Guest name')).toBeInTheDocument();
    await act(async () => esc()?.run());
    expect(screen.queryByLabelText('Guest name')).toBeNull();
    expect(host.onLeave).not.toHaveBeenCalled();
    await act(async () => esc()?.run());
    await waitFor(() => expect(host.onLeave).toHaveBeenCalledTimes(1));
  });

  it('New bill and Cancel bill go to the host', async () => {
    bills.p1 = bill('p1', { items: [line('cake')] });
    await openPanel('p1');
    pressInMenu('New bill');
    await waitFor(() => expect(host.onNewBill).toHaveBeenCalledTimes(1));
    pressInMenu('Cancel bill');
    press('Cancel bill');
    await waitFor(() => expect(host.onLeave).toHaveBeenCalledTimes(1));
    expect(cart.cancelQuotation).toHaveBeenCalledWith('p1');
    expect(address()).toBe(BOARD);
  });

  it('closed by the Back button, it still lands its save and then tells the board', async () => {
    bills.p1 = bill('p1');
    const view = await openPanel('p1');
    // The panel of the test before this one tells its host a moment after it was taken down.
    host.onSettled.mockClear();
    const save = hold(cart.add);
    press('Add Tea');
    await settle();
    view.rerender(tree('p1', false));
    await settle();
    expect(host.onSettled).not.toHaveBeenCalled();
    await act(async () => save.release());
    await waitFor(() => expect(host.onSettled).toHaveBeenCalledTimes(1));
    expect(bills.p1.items).toMatchObject([{ menuItemId: 'tea', quantity: 1 }]);
    expect(host.onLeave).not.toHaveBeenCalled();
  });

  it("shows the board's slots: guest tabs, its block on the order side, its More lines (H1–H3)", async () => {
    bills.p1 = bill('p1', { items: [sent('cake')], grandTotal: 860 });
    const onMove = vi.fn();
    render(
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter initialEntries={[BOARD]}>
          <TableSellScreen
            table={T1}
            visit="t1:0"
            purchaseId="p1"
            {...host}
            guestTabs={<Text>Guest tabs here</Text>}
            orderTop={<Text>Phone order block here</Text>}
            moreItems={[{ id: 'move', label: 'Move to another table', onSelect: onMove }]}
          />
        </MemoryRouter>
      </QueryClientProvider>,
    );
    await waitFor(() => expect(screen.getByRole('button', { name: 'Pay ₹860' })).toBeEnabled());
    expect(screen.getByText('Guest tabs here')).toBeInTheDocument();
    expect(screen.getByText('Phone order block here')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'More for T1' }));
    // The tabs offer "+ New guest", so New bill leaves the menu.
    expect(screen.queryByRole('menuitem', { name: 'New bill' })).toBeNull();
    fireEvent.click(screen.getByRole('menuitem', { name: 'Move to another table' }));
    expect(onMove).toHaveBeenCalledTimes(1);
  });

  it('with adds locked, the menu adds nothing and the order says why (H1)', async () => {
    render(
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter initialEntries={[BOARD]}>
          <TableSellScreen
            table={T1}
            visit="t1:0"
            purchaseId={null}
            {...host}
            addsLocked="Send the phone order to the kitchen first; then add more dishes here."
          />
        </MemoryRouter>
      </QueryClientProvider>,
    );
    expect(
      await screen.findByText(
        'Send the phone order to the kitchen first; then add more dishes here.',
      ),
    ).toBeInTheDocument();
    const tea = await screen.findByRole('button', { name: 'Add Tea' });
    fireEvent.click(tea);
    await settle();
    expect(cart.createQuotation).not.toHaveBeenCalled();
    expect(cart.add).not.toHaveBeenCalled();
  });
});

describe('stock lines at a table', () => {
  const lassi = {
    inventoryId: 'lot1',
    sellableRef: 'inventory:lot1',
    sellMode: 'direct',
    name: 'Lassi',
    quantity: 3,
    baseQuantity: 3,
    unitFactor: 1,
    saleUnit: 'NOS',
    priceToRetail: 20,
    maximumRetailPrice: 20,
    totalAmount: 60,
  };

  it('shows what the bill holds after a change, not what this screen expected', async () => {
    bills.p1 = bill('p1', { items: [lassi as unknown as ReturnType<typeof line>] });
    await open(tableSellHref(T1, 'p1'));
    // Another cashier added two meanwhile, so one more here makes six.
    cart.add.mockImplementationOnce(async () => {
      bills.p1.items = [{ ...lassi, quantity: 6, baseQuantity: 6 } as never];
      return answer(bills.p1);
    });
    fireEvent.click(screen.getByRole('button', { name: /increase/i }));
    await settle();
    expect(cart.add.mock.calls[0][0]).toMatchObject({
      purchaseId: 'p1',
      items: [{ id: 'lot1', quantity: 1, baseQuantity: 1 }],
    });
    expect(cart.add.mock.calls[0][0]).not.toHaveProperty('customerPartyType');
    expect(await screen.findByText(/6 items/)).toBeInTheDocument();
  });

  it('sends every one of several quick adds, once each', async () => {
    bills.p1 = bill('p1');
    await open(tableSellHref(T1, 'p1'));
    press('Add Lassi');
    press('Add Lassi');
    await waitFor(() => expect(cart.add).toHaveBeenCalledTimes(2));
    await settle();
    expect(cart.add).toHaveBeenCalledTimes(2);
    for (const [request] of cart.add.mock.calls) {
      expect(request).toMatchObject({ purchaseId: 'p1', items: [{ id: 'lot1', quantity: 1 }] });
    }
  });

  it('keeps a line whose removal failed', async () => {
    bills.p1 = bill('p1', { items: [lassi as unknown as ReturnType<typeof line>] });
    await open(tableSellHref(T1, 'p1'));
    cart.add.mockRejectedValueOnce(new Error('Network error'));
    fireEvent.click(screen.getByRole('button', { name: /remove/i }));
    await settle();
    expect(cart.add.mock.calls[0][0].items).toMatchObject([{ id: 'lot1', quantity: -3 }]);
    expect(screen.getByText('Lassi')).toBeInTheDocument();
    expect(useNotify.error).toHaveBeenCalledWith('Network error');
  });
});

describe('one dish on two lines', () => {
  const twice = () => {
    bills.p1 = bill('p1', {
      items: [
        { ...line('tea', 1), lineRef: 'a' },
        { ...line('tea', 3), lineRef: 'b' },
      ],
    });
  };
  const sent = () => cart.add.mock.lastCall?.[0].items;

  it('changes and removes by the quantity of the line that was tapped', async () => {
    twice();
    await open(tableSellHref(T1, 'p1'));
    const second = () => screen.getAllByRole('spinbutton')[1] as HTMLInputElement;
    await waitFor(() => expect(second().value).toBe('3'));
    fireEvent.change(second(), { target: { value: '2' } });
    fireEvent.blur(second());
    await waitFor(() =>
      expect(sent()).toEqual([{ sellableRef: 'menu:tea', quantity: -1, lineRef: 'b' }]),
    );
    await settle();

    cleanup();
    twice();
    await open(tableSellHref(T1, 'p1'));
    await waitFor(() => expect(screen.getAllByRole('button', { name: 'Remove' })).toHaveLength(2));
    fireEvent.click(screen.getAllByRole('button', { name: 'Remove' })[1]);
    await waitFor(() =>
      expect(sent()).toEqual([{ sellableRef: 'menu:tea', quantity: -3, lineRef: 'b' }]),
    );
  });

  it('names the tapped stock line when one lot is on two', async () => {
    const coke = (lineRef: string, quantity: number) => ({
      ...line('coke', quantity),
      sellableRef: 'inventory:l1',
      menuItemId: undefined,
      inventoryId: 'l1',
      baseQuantity: quantity,
      lineRef,
    });
    bills.p1 = bill('p1', { items: [coke('a', 1), coke('b', 3)] });
    await open(tableSellHref(T1, 'p1'));
    await waitFor(() => expect(screen.getAllByRole('button', { name: 'Remove' })).toHaveLength(2));
    fireEvent.click(screen.getAllByRole('button', { name: 'Remove' })[1]);
    await waitFor(() =>
      expect(sent()).toEqual([expect.objectContaining({ id: 'l1', lineRef: 'b', quantity: -3 })]),
    );
  });

  it('drops a cancelled line once its cancellation reaches the kitchen', async () => {
    bills.p1 = bill('p1', { items: [line('tea'), line('coke')] });
    await open(tableSellHref(T1, 'p1'));
    await waitFor(() => expect(screen.getAllByRole('button', { name: 'Remove' })).toHaveLength(2));
    // The punch sweeps the line away on the server.
    bills.p1.items.pop();
    press('Ticket sent');
    await waitFor(() => expect(screen.getAllByRole('button', { name: 'Remove' })).toHaveLength(1));
  });

  it('saves once when a typed quantity is entered with Enter', async () => {
    twice();
    await open(tableSellHref(T1, 'p1'));
    const first = () => screen.getAllByRole('spinbutton')[0] as HTMLInputElement;
    await waitFor(() => expect(first().value).toBe('1'));
    const before = cart.add.mock.calls.length;
    act(() => first().focus());
    fireEvent.change(first(), { target: { value: '5' } });
    fireEvent.keyDown(first(), { key: 'Enter' });
    await settle();
    expect(cart.add.mock.calls.length - before).toBe(1);
    expect(sent()).toEqual([{ sellableRef: 'menu:tea', quantity: 4, lineRef: 'a' }]);
  });
});

describe('ordinary Sell', () => {
  it('still opens a bill by itself and has no table header', async () => {
    await open('/dashboard/menu-sell');
    await waitFor(() => expect(cart.createQuotation).toHaveBeenCalledTimes(1));
    expect(cart.createQuotation.mock.calls[0][0]).not.toHaveProperty('cafeTableId');
    expect(screen.queryByRole('button', { name: 'Dine In' })).toBeNull();
    // Nothing of the order panel either (cafe-dine-in-ux E8): a page, with the page's keys.
    expect(screen.queryByRole('button', { name: 'Tables' })).toBeNull();
    expect(vi.mocked(usePageShortcuts).mock.lastCall?.[1]).toEqual({ layer: false });
  });

  it('keeps its own buttons and keys: nothing of the table screen shows (C8)', async () => {
    bills.c = bill('c', { items: [line('coke')], grandTotal: 10 });
    cart.listQuotations.mockResolvedValue({
      quotations: [{ purchaseId: 'c', status: 'CREATED', itemCount: 1, grandTotal: 10 }],
    });
    await open('/dashboard/menu-sell');
    await screen.findByText('coke');
    expect(screen.getByRole('button', { name: 'Process Payment' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Clear Cart' })).toBeEnabled();
    for (const name of ['Send to kitchen', 'Pay ₹10', 'Add items', /^More for/]) {
      expect(screen.queryByRole('button', { name })).toBeNull();
    }
    expect(slot.table).toBeUndefined();
    expect(screen.queryByText('Take away tick')).toBeNull();
    const keys = vi.mocked(usePageShortcuts).mock.lastCall?.[0] ?? [];
    expect(keys.map((key) => `${key.desktop} ${key.label}`)).toEqual([
      'F2 New bill',
      'F4 Customer',
      'F6 Price',
      'F7 Qty',
      'F8 Payment',
      'F9 Clear cart',
      'Esc Scan box',
    ]);
  });

  const summary = (purchaseId: string, customerName: string, tableBill: boolean) => ({
    purchaseId,
    status: 'CREATED',
    customerName,
    itemCount: 0,
    grandTotal: 0,
    tableBill,
  });
  function openBills() {
    bills.t = bill('t', { customerName: 'Table guest' });
    bills.c = bill('c', { customerName: 'Counter guest' });
    cart.listQuotations.mockResolvedValue({
      quotations: [summary('t', 'Table guest', true), summary('c', 'Counter guest', false)],
    });
  }

  it('leaves table bills to Dine In', async () => {
    openBills();
    await open('/dashboard/menu-sell');
    await waitFor(() => expect(cart.get).toHaveBeenCalledWith('c'));
    expect(cart.get).toHaveBeenCalledWith(undefined, { excludeTableBills: true });
    expect(cart.get).not.toHaveBeenCalledWith('t');
    expect(screen.queryByText('Table guest')).toBeNull();
  });

  it('drops a late reread of a bill the cashier has switched away from', async () => {
    openBills();
    bills.c.items = [line('coke')];
    // Stock lines: they are kept apart from menu lines, and were what a late reply overwrote.
    bills.t.items = ['soap', 'salt'].map((id) => ({
      ...line(id),
      menuItemId: undefined,
      inventoryId: id,
    }));
    shop.features = [];
    await open('/dashboard/menu-sell');
    await waitFor(() => expect(cart.get).toHaveBeenCalledWith('t'));
    await waitFor(() => expect(screen.getAllByRole('button', { name: 'Remove' })).toHaveLength(2));
    let answerLate!: () => void;
    const before = answer(bills.t);
    cart.get.mockImplementationOnce(
      () => new Promise((resolve) => (answerLate = () => resolve(before))),
    );
    press('Ticket sent');
    fireEvent.click(screen.getByRole('tab', { name: /Counter guest/ }));
    await settle();
    await waitFor(() => expect(screen.getAllByRole('button', { name: 'Remove' })).toHaveLength(1));
    await act(async () => answerLate());
    await settle();
    expect(screen.getAllByRole('button', { name: 'Remove' })).toHaveLength(1);
  });

  it.each([
    ['the plan lacks the feature', 'MENU_LIST', []],
    ['the shop is not a cafe', 'SKU_SCAN', ['CAFE_QR_ORDERING']],
  ])('lists every bill when %s', async (_why, sellSurface, features) => {
    shop.sellSurface = sellSurface;
    shop.features = features;
    openBills();
    await open('/dashboard/menu-sell');
    await waitFor(() => expect(cart.get).toHaveBeenCalledWith('t'));
    expect(cart.get).toHaveBeenCalledWith(undefined, { excludeTableBills: false });
  });
});
