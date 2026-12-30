/** @vitest-environment jsdom */
import { StrictMode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, useLocation, useNavigate } from 'react-router';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useNotify } from '@inventory-platform/session';
import { usePageShortcuts } from '@inventory-platform/shell';
import { Button, Input, Text } from '@inventory-platform/ui-kit';
import { tableSellHref } from '../lib/tableSell';
import type { AddToCartDto, CreateQuotationDto } from '../model/types';
import { ScanSellPage } from './ScanSellPage';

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
vi.mock('@inventory-platform/shell', () => ({ usePageGuide: vi.fn(), usePageShortcuts: vi.fn() }));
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
  }: {
    flushSaves?: () => Promise<boolean>;
    onSent?: () => void;
  }) => (
    <>
      <Button onClick={() => void flushSaves?.().then((ok) => flushed.push(ok))}>Flush</Button>
      <Button onClick={() => onSent?.()}>Ticket sent</Button>
    </>
  ),
}));
const flushed: boolean[] = [];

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
  })[];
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
const answer = (b: Bill) => structuredClone({ ...b, subTotal: 0, taxTotal: 0, grandTotal: 0 });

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
    expect(screen.getByRole('button', { name: 'New bill' })).toBeEnabled();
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
    press('New bill');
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

  it('pays after the saves, at the checkout of this table', async () => {
    bills.p1 = bill('p1', { items: [line('cake')] });
    await open(tableSellHref(T1, 'p1'));
    typeGuest('Rahul');
    cart.add.mockRejectedValueOnce(new Error('Network error'));
    press('Process Payment');
    await screen.findByText('Network error');
    expect(cart.updateStatus).not.toHaveBeenCalled();
    press('Process Payment');
    await waitFor(() => expect(address()).toMatch(/^\/dashboard\/checkout\?.*purchaseId=p1/));
    expect(address()).toContain('tableId=t1');
    expect(bills.p1.customerName).toBe('Rahul');
  });

  it('does not start payment when the screen is left while the bill saves', async () => {
    bills.p1 = bill('p1', { items: [line('cake')] });
    await open(tableSellHref(T1, 'p1'));
    // Paying saves the just-typed customer first; hold that save.
    const save = hold<AddToCartDto>(cart.add);
    typeGuest('Rahul');
    press('Process Payment');
    await act(async () => go('/dashboard'));
    await act(async () => save.release());
    await settle();
    expect(cart.updateStatus).not.toHaveBeenCalled();
    expect(address()).toBe('/dashboard');
  });

  it('cancels the bill and goes back without opening another', async () => {
    bills.p1 = bill('p1', { items: [line('cake')] });
    await open(tableSellHref(T1, 'p1'));
    press('Cancel bill');
    const buttons = screen.getAllByRole('button', { name: 'Cancel bill' });
    fireEvent.click(buttons[buttons.length - 1]);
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
