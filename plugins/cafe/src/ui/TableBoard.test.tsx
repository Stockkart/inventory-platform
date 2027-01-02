/** @vitest-environment jsdom */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ReactNode } from 'react';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, useLocation, useNavigate } from 'react-router';
import { Box, Button, Input, Text, productChrome } from '@inventory-platform/ui-kit';
import { TableBoard } from './TableBoard';
import type { TableOrder } from '../types/tableOrders';
import type { BoardSession, BoardTable } from '../types/tables';

const api = vi.hoisted(() => ({ board: vi.fn(), create: vi.fn(), getSettings: vi.fn() }));
const cart = vi.hoisted(() => ({ get: vi.fn(), add: vi.fn(), updateStatus: vi.fn() }));
const kot = vi.hoisted(() => ({ punch: vi.fn() }));
const print = vi.hoisted(() => ({ kot: vi.fn(), bill: vi.fn() }));
const onAction = vi.hoisted(() => vi.fn());
const guestActions = vi.hoisted(() => ({
  confirm: vi.fn(async () => true),
  merge: vi.fn(),
  moveTable: vi.fn(),
  closeSession: vi.fn(),
}));
const notify = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
const screens = vi.hoisted(() => [] as { table: unknown; visit: string }[]);

vi.mock('../api/cafe-tables.api', () => ({ cafeTablesApi: api }));
const orders = vi.hoisted(() => ({
  served: vi.fn(),
  notServed: vi.fn(),
  captainChoices: vi.fn(),
  setCaptain: vi.fn(),
}));
vi.mock('../api/cafe-table-orders.api', () => ({ cafeTableOrdersApi: orders }));
vi.mock('../api/cafe-kot.api', () => ({ cafeKotApi: kot }));
vi.mock('../lib/printKot', () => ({ printKot: print.kot }));
vi.mock('../lib/printOrder', () => ({ reprintBill: print.bill }));
vi.mock('@inventory-platform/session', () => ({ useNotify: notify }));
// The barrel reaches the shop API; the address it builds is tested in core/product.
vi.mock('@inventory-platform/product', () => ({
  CustomerBalanceTag: () => null,
  cartApi: cart,
  CustomerSearchPanel: ({
    walkInName,
    onWalkInNameChange,
  }: {
    walkInName: string;
    onWalkInNameChange: (name: string) => void;
  }) => (
    <Input
      aria-label="Customer name"
      value={walkInName}
      onChange={(e) => onWalkInNameChange(e.target.value)}
    />
  ),
  roundMoney: (n: number) => Math.round(n * 100) / 100,
  DINE_IN_PATH: '/dashboard/cafe-orders',
  // The address of a table's order panel, as core/product builds it.
  tableSellHref: (t: { tableId: string }, bill?: string) =>
    `/dashboard/cafe-orders?tableId=${t.tableId}${bill ? `&purchaseId=${bill}` : ''}`,
  // The Sell screen of the table; the real one is tested in core/product.
  TableSellScreen: (props: {
    table: { tableId: string; tableName: string; multiple: boolean };
    visit: string;
    purchaseId: string | null;
    onBillOpened: (id: string) => void;
    onLeave: () => void;
    onNewBill: () => void;
    onSettled: () => void;
    orderStatus?: ReactNode;
    orderTop?: ReactNode;
    guestTabs?: ReactNode;
    moreItems?: { id: string; label: string; onSelect: () => void }[];
    addsLocked?: string;
  }) => {
    screens.push(props);
    return (
      <Box>
        {props.guestTabs}
        {props.orderTop}
        {props.orderStatus}
        {props.addsLocked ? <Text>Locked: {props.addsLocked}</Text> : null}
        {(props.moreItems ?? []).map((item) => (
          <Button key={item.id} onClick={item.onSelect}>
            {`Panel: ${item.label}`}
          </Button>
        ))}
        <Text>
          Sell {props.table.tableName} bill {props.purchaseId ?? 'none'} visit {props.visit}
        </Text>
        <Button onClick={props.onLeave}>Leave table</Button>
        <Button onClick={() => props.onBillOpened('new1')}>First item</Button>
        <Button onClick={props.onNewBill}>Another bill</Button>
        <Button onClick={props.onSettled}>Saves landed</Button>
      </Box>
    );
  },
  tableCheckoutHref: (t: { tableId: string }, bill: string) => `/checkout/${t.tableId}/${bill}`,
}));

const session = (over: Partial<BoardSession> = {}): BoardSession => ({
  groupId: 'g1',
  purchaseId: 'p1',
  billStatus: 'CREATED',
  customerName: 'Rahul',
  openedAt: '2026-12-29T14:12:00Z',
  amountDue: 924,
  amountPaid: 0,
  waitingCount: 0,
  stalledCount: 0,
  paidOnly: false,
  ...over,
});
const table = (name: string, ...sessions: BoardSession[]): BoardTable => ({
  id: name.toLowerCase(),
  name,
  active: true,
  sessions,
});

/** A whole phone order, for the tests that draw its ticket in the table's panel. */
const phoneOrder: TableOrder = {
  id: 'o1',
  orderNo: 7,
  tableId: 't1',
  tableName: 'T1',
  groupId: 'g1',
  status: 'READY',
  customerName: 'Rahul',
  customerPhone: '9876543210',
  existingCustomerId: null,
  existingCustomerName: null,
  lines: [],
  amount: 100,
  paid: 0,
  balance: 100,
  paidBreakdown: [],
  holdState: 'live',
  rejectReason: null,
  createdAt: '',
  paidClaimedAt: null,
  purchaseId: null,
  kotPending: false,
  soldOut: false,
};

let go: ReturnType<typeof useNavigate>;
function Where() {
  const location = useLocation();
  go = useNavigate();
  return <output data-testid="where">{location.pathname + location.search}</output>;
}

function renderBoard(
  orders: TableOrder[] = [],
  cooking: TableOrder[] = [],
  at = '/',
  key: {
    keyShown?: boolean;
    onHideKey?: () => void;
    soundOn?: boolean;
    onSoundChange?: (on: boolean) => void;
  } = {},
  delivered: TableOrder[] = [],
) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const onFree = vi.fn();
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[at]}>
        <TableBoard
          orders={orders}
          cooking={cooking}
          delivered={delivered}
          ordersError={null}
          busy={false}
          printPending={() => false}
          onAction={onAction}
          onConfirmPayment={guestActions.confirm}
          onMerge={guestActions.merge}
          onMoveTable={guestActions.moveTable}
          onCloseSession={guestActions.closeSession}
          onFree={onFree}
          {...key}
        />
        <Where />
      </MemoryRouter>
    </QueryClientProvider>,
  );
  return { onFree };
}
/** Opens the first guest's Guest sheet from their name (I4) and presses one of its buttons. */
async function menu(item: string) {
  fireEvent.click((await screen.findAllByRole('button', { name: /^Guest: / }))[0]);
  fireEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: item }));
}
/** Opens the items dialog from the first guest's item count. */
async function viewItems() {
  fireEvent.click((await screen.findAllByRole('button', { name: /^View items, / }))[0]);
  return within(await screen.findByRole('dialog'));
}
const where = () => screen.getByTestId('where').textContent;
const ORDER_T1 = '/dashboard/cafe-orders?tableId=t1&purchaseId=p1';
const show = (...tables: BoardTable[]) =>
  api.board.mockResolvedValue({ multipleCustomers: false, tables });
/** A shop that takes several customers a table (the seed's). */
const showMany = (...tables: BoardTable[]) =>
  api.board.mockResolvedValue({ multipleCustomers: true, tables });

describe('TableBoard', () => {
  // A returned mock would run as a teardown.
  beforeEach(() => {
    show(table('T1', session()), table('T2'));
  });
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
    screens.length = 0;
  });

  it('shows a taken table as a card with its state, customer, time open and main button', async () => {
    show(
      table('T1', session({ itemCount: 5, unsentCount: 0, cookingCount: 1 })),
      table('T2'),
      table(
        'T3',
        session({ amountDue: 0, customerName: null, purchaseId: null, billStatus: null }),
      ),
    );
    renderBoard();
    const card = await screen.findByRole('group', { name: 'T1' });
    const first = within(card);
    expect(first.getByRole('button', { name: 'T1, only payment left' })).toBeTruthy();
    expect(card.className).toContain(productChrome.cafeTableToPay);
    expect(first.getByText('Rahul')).toBeTruthy();
    expect(first.getByText(/^(\d+ h )?\d+ min ·$/)).toBeTruthy();
    // The item count is its own control, on the time's line.
    const items = first.getByRole('button', { name: 'View items, T1, Rahul' });
    expect(items.textContent).toBe('5 items ›');
    expect(items.className).toContain(productChrome.cafeTableItems);
    expect(items.parentElement?.className).toContain(productChrome.cafeTableGuestMeta);
    // Two plain lines (F1); an older API without inKitchenCount still says the kitchen has it.
    expect(first.getByText('In kitchen')).toBeTruthy();
    expect(first.getByText('₹924 unpaid')).toBeTruthy();
    expect(first.getByRole('button', { name: 'Pay ₹924' })).toBeTruthy();
    const free = screen.getByRole('button', { name: 'T2, Free' });
    expect(free.textContent).toBe('T2+ Order');
    const third = within(screen.getByRole('group', { name: 'T3' }));
    expect(third.getByRole('button', { name: 'T3, paid' })).toBeTruthy();
    expect(third.getByText('Guest')).toBeTruthy();
    expect(third.getByRole('group', { name: /Guest, opened 7:42\sPM/ })).toBeTruthy();
    expect(screen.getByRole('group', { name: 'T3' }).className).toContain(
      productChrome.cafeTablePaid,
    );
  });

  it('works with an older API: no item count, no Not sent state', async () => {
    renderBoard();
    const first = within(await screen.findByRole('group', { name: 'T1' }));
    expect(first.getByRole('button', { name: 'T1, only payment left' })).toBeTruthy();
    expect(first.getByText(/^(\d+ h )?\d+ min ·$/)).toBeTruthy();
    expect(first.getByRole('button', { name: 'View items, T1, Rahul' }).textContent).toBe(
      'View items ›',
    );
    expect(first.getByRole('button', { name: 'Pay ₹924' })).toBeTruthy();
  });

  it('builds cards for equal heights: one guest keeps the main button at the bottom', async () => {
    show(
      table('T1', session({ itemCount: 2, cookingCount: 1 })),
      table(
        'T2',
        session({ groupId: 'g2' }),
        session({ groupId: 'g3', purchaseId: 'p3', customerName: 'Ananya' }),
      ),
      table('T3'),
    );
    renderBoard();
    const single = await screen.findByRole('group', { name: 'T1' });
    const shared = screen.getByRole('group', { name: 'T2' });
    // The grid stretches cards and free tiles alike; the CSS does the rest.
    const grid = single.parentElement;
    expect(grid?.className).toContain(productChrome.cafeTableGrid);
    expect(screen.getByRole('button', { name: 'T3, Free' }).parentElement).toBe(grid);
    expect(single.className).toContain(productChrome.cafeTableCardSingle);
    expect(shared.className).not.toContain(productChrome.cafeTableCardSingle);
    // The main button is the last thing in a guest's block, in the part pushed to the bottom.
    const pay = within(single).getByRole('button', { name: 'Pay ₹924' });
    expect(pay.parentElement?.className).toContain(productChrome.cafeTableGuestActions);
    const guest = within(single).getByRole('group', { name: 'Rahul' });
    expect(guest.className).toContain(productChrome.cafeTableGuest);
    expect(guest.lastElementChild).toBe(pay.parentElement);
    expect(within(shared).getAllByRole('group')).toHaveLength(2);
  });

  it('shows a table with a waiting or stalled order as needing the cashier, never as paid', async () => {
    show(
      table('T1', session({ amountDue: 0, waitingCount: 1 })),
      table('T2', session({ amountDue: 0, stalledCount: 1 })),
    );
    renderBoard();
    const waiting = await screen.findByRole('group', { name: 'T1' });
    const stalled = screen.getByRole('group', { name: 'T2' });
    expect(within(waiting).getByRole('button', { name: 'T1, needs you' })).toBeTruthy();
    expect(within(stalled).getByRole('button', { name: 'T2, needs you' })).toBeTruthy();
    expect(waiting.className).toContain(productChrome.cafeTableAttention);
    expect(stalled.className).toContain(productChrome.cafeTableAttention);
    expect(waiting.textContent).not.toContain('Paid');
    expect(stalled.textContent).not.toContain('Paid');
  });

  it('shows a bill with items the kitchen has not got as Not sent, with Send to kitchen', async () => {
    show(table('T1', session({ itemCount: 4, unsentCount: 1 })));
    kot.punch.mockResolvedValue([{ kotId: 'k1' }]);
    renderBoard();
    const card = within(await screen.findByRole('group', { name: 'T1' }));
    expect(card.getByRole('button', { name: 'T1, needs you' })).toBeTruthy();
    expect(card.getByText('Not sent')).toBeTruthy();
    expect(card.queryByRole('button', { name: 'Pay ₹924' })).toBeNull();
    fireEvent.click(card.getByRole('button', { name: 'KOT' }));
    await waitFor(() => expect(print.kot).toHaveBeenCalledWith('k1'));
    expect(kot.punch).toHaveBeenCalledTimes(1);
    expect(print.bill).not.toHaveBeenCalled();
    await waitFor(() => expect(notify.success).toHaveBeenCalledWith('T1 sent to kitchen'));
  });

  it('keeps paying one menu away while the main button sends to the kitchen', async () => {
    show(table('T1', session({ itemCount: 4, unsentCount: 1 })));
    cart.get.mockResolvedValue({ status: 'CREATED', grandTotal: 924, items: [] });
    renderBoard();
    await menu('Pay ₹924');
    expect(await screen.findByRole('dialog', { name: 'Pay · T1 · Rahul' })).toBeTruthy();
  });

  it('gives each guest of a shared table their own block, button and menu', async () => {
    show(
      table(
        'T1',
        session({ purchaseId: null, billStatus: null, waitingCount: 1, amountDue: 590 }),
        session({ groupId: 'g2', purchaseId: 'p2', customerName: 'Ananya', amountDue: 370 }),
      ),
    );
    renderBoard([{ id: 'o1', groupId: 'g1', status: 'READY' } as TableOrder]);
    const card = within(await screen.findByRole('group', { name: 'T1' }));
    // The table takes its most urgent guest's state.
    expect(card.getByRole('button', { name: 'T1, needs you' })).toBeTruthy();
    // Numbered, so one guest's words are not read as the other's (G5).
    const rahul = within(card.getByRole('group', { name: 'Guest 1, Rahul' }));
    const ananya = within(card.getByRole('group', { name: 'Guest 2, Ananya' }));
    expect(rahul.getByText('Guest 1')).toBeTruthy();
    expect(ananya.getByText('Guest 2')).toBeTruthy();
    expect(rahul.getByRole('button', { name: 'Accept & KOT' })).toBeTruthy();
    expect(rahul.getByText('Waiting for you')).toBeTruthy();
    expect(ananya.getByRole('button', { name: 'Pay ₹370' })).toBeTruthy();
    expect(rahul.getByRole('button', { name: 'Guest: Rahul, phone order, T1' })).toBeTruthy();
    expect(ananya.getByRole('button', { name: 'Guest: Ananya, T1' })).toBeTruthy();
    expect(card.queryByRole('button', { name: /^More for / })).toBeNull();
  });

  it('keeps a paid table whose food is out as Paid with Served, and Free table in the sheet (G1, G2)', async () => {
    show(
      table(
        'T1',
        session({
          billStatus: 'COMPLETED',
          amountDue: 0,
          paidOnly: true,
          itemCount: 9,
          unsentCount: 0,
          cookingCount: 0,
          inKitchenCount: 1,
          paidNotServed: true,
          lastPaymentMode: 'CASH',
          lastPaymentAt: '2026-12-31T05:00:00Z',
          lastPaymentAmount: 860,
        }),
      ),
    );
    renderBoard();
    const card = within(await screen.findByRole('group', { name: 'T1' }));
    expect(card.getByRole('button', { name: 'T1, paid' })).toBeTruthy();
    expect(card.getByText('In kitchen')).toBeTruthy();
    expect(card.getByText('Paid ✓ ₹860 · Cash · 10:30 am')).toBeTruthy();
    expect(card.getByRole('button', { name: 'Served' })).toBeTruthy();
    expect(card.queryByRole('button', { name: 'Free table' })).toBeNull();
    fireEvent.click(card.getByRole('button', { name: 'Guest: Rahul, T1' }));
    const sheet = within(await screen.findByRole('dialog'));
    expect(sheet.getByRole('button', { name: 'Free table' })).toBeTruthy();
    // A paid bill takes no new customer, and a paid guest is not moved or merged.
    expect(sheet.queryByRole('button', { name: 'Edit' })).toBeNull();
    expect(sheet.queryByRole('button', { name: 'Move to another table' })).toBeNull();
  });

  it("keeps the table's own colour as a stripe", async () => {
    show({ ...table('T1', session()), color: 'rose' }, table('T3', session()), {
      ...table('T4'),
      color: 'teal',
    });
    renderBoard();
    const own = await screen.findByRole('group', { name: 'T1' });
    expect(own.className).toContain(productChrome.cafeTableStripeRose);
    expect(screen.getByRole('group', { name: 'T3' }).className).not.toContain(
      productChrome.cafeTableStripe,
    );
    expect(screen.getByRole('button', { name: 'T4, Free' }).className).toContain(
      productChrome.cafeTableStripeTeal,
    );
  });

  it('says Paid in words, and frees a table held only by paid orders after a question', async () => {
    show(
      table(
        'T1',
        session({
          purchaseId: null,
          billStatus: null,
          amountDue: 0,
          amountPaid: 150,
          paidOnly: true,
        }),
      ),
      table('T2', session()),
    );
    const { onFree } = renderBoard();
    const paid = within(await screen.findByRole('group', { name: 'T1' }));
    expect(paid.getByText('Paid ✓ ₹150')).toBeTruthy();
    expect(within(screen.getByRole('group', { name: 'T2' })).queryByText('Free table')).toBeNull();
    fireEvent.click(paid.getByRole('button', { name: 'Free table' }));
    expect(onFree).not.toHaveBeenCalled();
    fireEvent.click(
      within(screen.getByRole('dialog', { name: 'Free T1?' })).getByRole('button', {
        name: 'Free table',
      }),
    );
    expect(onFree).toHaveBeenCalledWith('g1');
  });

  it('opens the pay sheet over the board when Pay is tapped, and pays in one more tap', async () => {
    cart.get.mockResolvedValue({
      status: 'CREATED',
      grandTotal: 924,
      items: [{ name: 'Veg Thali', quantity: 2, totalAmount: 924, kotSentQuantity: 2 }],
    });
    cart.updateStatus.mockResolvedValue({});
    renderBoard();
    fireEvent.click(await screen.findByRole('button', { name: 'Pay ₹924' }));
    const sheet = within(await screen.findByRole('dialog', { name: 'Pay · T1 · Rahul' }));
    // Nothing is written until a tender is picked, and the board stays behind the sheet.
    expect(cart.updateStatus).not.toHaveBeenCalled();
    expect(where()).toBe('/');
    fireEvent.click(await sheet.findByRole('button', { name: 'Cash' }));
    fireEvent.click(await sheet.findByRole('button', { name: 'Confirm cash ₹924' }));
    await waitFor(() => expect(notify.success).toHaveBeenCalledWith('T1 paid ₹924 · Cash'));
    expect(cart.updateStatus.mock.calls.map(([call]) => call.status)).toEqual([
      'PENDING',
      'COMPLETED',
    ]);
    await waitFor(() => expect(print.bill).toHaveBeenCalledWith('p1'));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    // The board is read again, so the table shows free without waiting for the poll.
    await waitFor(() => expect(api.board.mock.calls.length).toBeGreaterThan(1));
  });

  it('opens the order panel on the guest, not the pay sheet, while a phone order still waits', async () => {
    renderBoard([phoneOrder]);
    fireEvent.click(await screen.findByRole('button', { name: 'Pay ₹924' }));
    expect(where()).toBe(ORDER_T1);
    expect(screen.getByRole('dialog', { name: 'Order for T1' })).toBeTruthy();
    // The phone order sits at the top of the order side (H2).
    expect(screen.getByRole('article', { name: 'Phone order 7' })).toBeTruthy();
    expect(cart.get).not.toHaveBeenCalled();
  });

  it('still opens the payment page for a bill with money to hand back', async () => {
    show(table('T1', session({ amountDue: 0, amountPaid: 1000, amountToReturn: 76 })));
    cart.updateStatus.mockResolvedValue({});
    renderBoard();
    fireEvent.click(await screen.findByRole('button', { name: 'Return ₹76' }));
    await waitFor(() => expect(where()).toBe('/checkout/t1/p1'));
    expect(cart.updateStatus).toHaveBeenCalledWith({
      purchaseId: 'p1',
      status: 'PENDING',
      paymentMethod: 'CASH',
    });
  });

  it('lists what was ordered, when the guest came and the total in the items dialog', async () => {
    cart.get.mockResolvedValue({
      grandTotal: 300,
      items: [
        { name: 'Veg Momos', quantity: 2, baseQuantity: 2, kotSentQuantity: 2, totalAmount: 120 },
        { name: 'Masala Chai', quantity: 3, baseQuantity: 3, kotSentQuantity: 1, totalAmount: 90 },
        { name: 'Lassi', quantity: 1, baseQuantity: 1, totalAmount: 90 },
      ],
    });
    renderBoard();
    const dialog = await viewItems();
    expect(screen.getByRole('dialog', { name: 'T1 · Rahul' })).toBeTruthy();
    expect(dialog.getByText(/^Came .*7:42\s?pm$/i)).toBeTruthy();
    const lines = within(await dialog.findByRole('list', { name: 'Ordered' })).getAllByRole(
      'listitem',
    );
    // Only lines the kitchen has not got are marked.
    expect(lines.map((line) => line.textContent)).toEqual([
      '2Veg Momos₹120',
      '3Masala Chai2 not sent₹90',
      '1LassiNot sent₹90',
    ]);
    expect(dialog.getByText('Total').parentElement?.textContent).toBe('Total₹300');
    expect(cart.get).toHaveBeenCalledWith('p1');
  });

  it('lists a phone order that has no bill yet, marked Not sent', async () => {
    show(table('T1', session({ purchaseId: null, billStatus: null, waitingCount: 1 })));
    const lines = [{ name: 'Cold Coffee', quantity: 2, lineTotal: 240 }];
    renderBoard([{ ...phoneOrder, amount: 240, lines } as TableOrder]);
    const dialog = await viewItems();
    expect(dialog.getByRole('listitem').textContent).toBe('2Cold CoffeeNot sent₹240');
    expect(dialog.getByText('Total').parentElement?.textContent).toBe('Total₹240');
    expect(cart.get).not.toHaveBeenCalled();
    // Every card opens the order panel (H1), and the main action is the card's.
    expect(dialog.getAllByRole('button').map((button) => button.textContent)).toEqual([
      '×',
      'Open order',
      'Print bill',
      'Accept & KOT',
    ]);
    fireEvent.click(dialog.getByRole('button', { name: 'Accept & KOT' }));
    expect(onAction).toHaveBeenCalledWith('kot', expect.objectContaining({ id: 'o1' }));
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('gives focus back to the item count when the items dialog closes', async () => {
    cart.get.mockResolvedValue({ items: [] });
    renderBoard();
    await viewItems();
    fireEvent.click(screen.getByRole('button', { name: 'Close dialog' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.activeElement).toBe(
      screen.getByRole('button', { name: 'View items, T1, Rahul' }),
    );
  });

  it('does not open the bill when the item count is tapped', async () => {
    cart.get.mockResolvedValue({ items: [] });
    renderBoard();
    await viewItems();
    expect(where()).toBe('/');
  });

  it('adds items from the items dialog as a tap on the card does', async () => {
    cart.get.mockResolvedValue({ items: [] });
    renderBoard();
    const dialog = await viewItems();
    fireEvent.click(dialog.getByRole('button', { name: 'Open order' }));
    expect(where()).toBe(ORDER_T1);
    expect(screen.getByRole('dialog', { name: 'Order for T1' })).toBeTruthy();
  });

  it('prints the bill from the items dialog and stays open', async () => {
    cart.get.mockResolvedValue({ items: [] });
    renderBoard();
    const dialog = await viewItems();
    fireEvent.click(dialog.getByRole('button', { name: 'Print bill' }));
    await waitFor(() => expect(print.bill).toHaveBeenCalledWith('p1'));
    expect(screen.getByRole('dialog', { name: 'T1 · Rahul' })).toBeTruthy();
    expect(kot.punch).not.toHaveBeenCalled();
  });

  it('opens the pay sheet from the items dialog, as the card button does', async () => {
    cart.get.mockResolvedValue({ status: 'CREATED', grandTotal: 924, items: [] });
    renderBoard();
    const dialog = await viewItems();
    fireEvent.click(dialog.getByRole('button', { name: 'Pay ₹924' }));
    // The items dialog has gone; the one dialog left is the sheet with its tenders.
    const sheet = within(await screen.findByRole('dialog', { name: 'Pay · T1 · Rahul' }));
    expect(await sheet.findByRole('button', { name: 'Cash' })).toBeTruthy();
    expect(screen.getAllByRole('dialog')).toHaveLength(1);
    expect(cart.updateStatus).not.toHaveBeenCalled();
  });

  it('sends to the kitchen from the items dialog, as the card button does', async () => {
    show(table('T1', session({ itemCount: 4, unsentCount: 1 })));
    cart.get.mockResolvedValue({ items: [] });
    kot.punch.mockResolvedValue([{ kotId: 'k1' }]);
    renderBoard();
    const dialog = await viewItems();
    fireEvent.click(dialog.getByRole('button', { name: 'KOT' }));
    await waitFor(() => expect(print.kot).toHaveBeenCalledWith('k1'));
    expect(kot.punch).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('opens the payment page from the items dialog once payment was started', async () => {
    show(table('T1', session({ billStatus: 'PENDING' })));
    cart.get.mockResolvedValue({ items: [] });
    renderBoard();
    const dialog = await viewItems();
    expect(dialog.queryByRole('button', { name: 'Add items' })).toBeNull();
    fireEvent.click(dialog.getByRole('button', { name: 'Payment page' }));
    expect(where()).toBe('/checkout/t1/p1');
  });

  it('the guest line opens the Guest sheet: name, captain, when they came and the other actions (I4)', async () => {
    cart.get.mockResolvedValue({ customerPhone: '98765 43210', items: [] });
    show(table('T1', session({ captainName: 'Ravi', unsentCount: 0 })));
    renderBoard();
    const card = within(await screen.findByRole('group', { name: 'T1' }));
    expect(card.queryByRole('button', { name: /^More for / })).toBeNull();
    fireEvent.click(card.getByRole('button', { name: 'Guest: Rahul, T1' }));
    const sheet = within(await screen.findByRole('dialog'));
    expect(sheet.getByRole('heading', { name: 'T1 · Rahul' })).toBeTruthy();
    expect(await sheet.findByText('Rahul · 98765 43210')).toBeTruthy();
    expect(sheet.getByText('Ravi')).toBeTruthy();
    expect(sheet.getByText(/7:42\s?pm · /i)).toBeTruthy();
    expect(
      within(sheet.getByRole('group', { name: 'Actions' }))
        .getAllByRole('button')
        .map((b) => b.textContent),
    ).toEqual(['Print bill', 'Move to another table']);
    fireEvent.click(sheet.getByRole('button', { name: 'Close' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(document.activeElement).toBe(card.getByRole('button', { name: 'Guest: Rahul, T1' }));
  });

  it('the time on the guest line opens the sheet, and the item count still opens the items', async () => {
    renderBoard();
    const card = within(await screen.findByRole('group', { name: 'T1' }));
    fireEvent.click(card.getByText(/ ·$/));
    expect(await screen.findByRole('heading', { name: 'T1 · Rahul' })).toBeTruthy();
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Close' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    fireEvent.click(card.getByRole('button', { name: /^View items, / }));
    expect(await screen.findByText(/^Came .*7:42\s?pm$/i)).toBeTruthy();
    expect(where()).toBe('/');
  });

  it("Move and Merge in the sheet are the page's own actions", async () => {
    show(table('T1', session(), session({ groupId: 'g2', customerName: 'Ananya' })));
    renderBoard();
    await menu('Move to another table');
    expect(guestActions.moveTable).toHaveBeenCalledWith(
      expect.objectContaining({ groupId: 'g1' }),
      expect.objectContaining({ name: 'T1' }),
    );
    await menu('Merge into another guest');
    expect(guestActions.merge).toHaveBeenCalledWith(
      expect.objectContaining({ groupId: 'g1' }),
      expect.objectContaining({ name: 'T1' }),
    );
  });

  it('the captain line opens the picker: recent chips, staff, search, a typed name, Remove (I5, I6)', async () => {
    orders.captainChoices.mockResolvedValue({
      people: [
        { name: 'Asha', kind: 'EMPLOYEE' },
        { name: 'Owner Sir', kind: 'LOGIN' },
        { name: 'Ravi', kind: 'EMPLOYEE' },
      ],
      recent: ['Bhola', 'Ravi'],
    });
    orders.setCaptain.mockResolvedValue(undefined);
    show(table('T1', session()), table('T3', session({ groupId: 'g3', captainName: 'Ravi' })));
    renderBoard();
    expect(await screen.findByRole('button', { name: 'Captain: Ravi, T3, Rahul' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Pick captain, T1, Rahul' }));
    let picker = within(await screen.findByRole('dialog'));
    expect(picker.getByRole('heading', { name: 'Pick captain · T1' })).toBeTruthy();
    expect(picker.queryByRole('button', { name: 'Remove' })).toBeNull();
    expect(picker.queryByRole('button', { name: 'Cancel' })).toBeNull();
    const recent = within(await picker.findByRole('group', { name: 'Recent' }));
    expect(recent.getAllByRole('button').map((b) => b.textContent)).toEqual(['BHBhola', 'RARavi']);
    const staff = within(picker.getByRole('group', { name: 'Staff' }));
    // Logins stay out unless picked before.
    expect(staff.getAllByRole('button').map((b) => b.textContent)).toEqual(['ASAsha', 'RARavi']);
    fireEvent.change(picker.getByLabelText('Search or type a name'), { target: { value: 'ash' } });
    expect(picker.queryByRole('group', { name: 'Recent' })).toBeNull();
    const matches = within(picker.getByRole('group', { name: 'Matches' }));
    expect(matches.getAllByRole('button').map((b) => b.textContent)).toEqual([
      'ASAsha',
      'Use “ash”',
    ]);
    fireEvent.click(matches.getByRole('button', { name: /Asha/ }));
    await waitFor(() => expect(orders.setCaptain).toHaveBeenCalledWith('g1', 'Asha'));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());

    fireEvent.click(screen.getByRole('button', { name: 'Pick captain, T1, Rahul' }));
    picker = within(await screen.findByRole('dialog'));
    fireEvent.change(picker.getByLabelText('Search or type a name'), {
      target: { value: ' Kiran ' },
    });
    fireEvent.click(picker.getByRole('button', { name: 'Use “Kiran”' }));
    await waitFor(() => expect(orders.setCaptain).toHaveBeenLastCalledWith('g1', 'Kiran'));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());

    fireEvent.click(screen.getByRole('button', { name: 'Captain: Ravi, T3, Rahul' }));
    picker = within(await screen.findByRole('dialog'));
    expect(picker.getByText('Now:')).toBeTruthy();
    expect(
      within(picker.getByRole('group', { name: 'Recent' })).getByRole('button', {
        name: /Ravi/,
        pressed: true,
      }),
    ).toBeTruthy();
    fireEvent.click(picker.getByRole('button', { name: 'Remove' }));
    await waitFor(() => expect(orders.setCaptain).toHaveBeenLastCalledWith('g3', ''));
  });

  it('still takes a typed captain when the names cannot be read', async () => {
    orders.captainChoices.mockRejectedValue(new Error('offline'));
    orders.setCaptain.mockResolvedValue(undefined);
    renderBoard();
    fireEvent.click(await screen.findByRole('button', { name: 'Pick captain, T1, Rahul' }));
    const picker = within(await screen.findByRole('dialog'));
    fireEvent.change(picker.getByLabelText('Search or type a name'), { target: { value: 'Ravi' } });
    fireEvent.keyDown(picker.getByLabelText('Search or type a name'), { key: 'Enter' });
    await waitFor(() => expect(orders.setCaptain).toHaveBeenCalledWith('g1', 'Ravi'));
  });

  it('the Guest sheet changes the captain in its place, with Back to the sheet', async () => {
    orders.captainChoices.mockResolvedValue({
      people: [{ name: 'Asha', kind: 'EMPLOYEE' }],
      recent: [],
    });
    orders.setCaptain.mockResolvedValue(undefined);
    renderBoard();
    await menu('Pick captain');
    const sheet = within(screen.getByRole('dialog'));
    fireEvent.click(await sheet.findByRole('button', { name: /Asha/ }));
    await waitFor(() => expect(orders.setCaptain).toHaveBeenCalledWith('g1', 'Asha'));
    expect(await sheet.findByRole('heading', { name: 'T1 · Rahul' })).toBeTruthy();
  });

  it('prints the bill from the menu', async () => {
    renderBoard();
    await menu('Print bill');
    await waitFor(() => expect(print.bill).toHaveBeenCalledWith('p1'));
    expect(kot.punch).not.toHaveBeenCalled();
  });

  it("prints the paid orders' own bills when there is no shared bill", async () => {
    show(
      table('T1', session({ purchaseId: null, billStatus: null, amountDue: 0, paidOnly: true })),
    );
    const sent = { id: 'o1', groupId: 'g1', status: 'SENT', billed: true, purchaseId: 'own' };
    renderBoard([], [sent as TableOrder]);
    await menu('Print bill');
    await waitFor(() => expect(onAction).toHaveBeenCalledWith('reprintBill', sent));
  });

  it('says so when there is no bill to print yet', async () => {
    show(table('T1', session({ purchaseId: null, billStatus: null })));
    renderBoard();
    await menu('Print bill');
    await waitFor(() => expect(notify.error).toHaveBeenCalledWith('T1: no bill to print yet.'));
  });

  it('sends the ticket and prints the bill for a prepaid one', async () => {
    show(table('T1', session({ amountDue: 0, amountPaid: 150, unsentCount: 2 })));
    kot.punch.mockResolvedValue([{ kotId: 'k1' }]);
    renderBoard();
    fireEvent.click(await screen.findByRole('button', { name: 'KOT' }));
    await waitFor(() => expect(print.bill).toHaveBeenCalledWith('p1'));
    expect(print.kot).toHaveBeenCalledWith('k1');
  });

  it('with an older API, sends to the kitchen from the menu and says when nothing is new', async () => {
    kot.punch.mockResolvedValue([]);
    renderBoard();
    await menu('KOT');
    await waitFor(() =>
      expect(notify.error).toHaveBeenCalledWith('T1: nothing new to send to the kitchen.'),
    );
    expect(print.kot).not.toHaveBeenCalled();
  });

  it('sends a waiting order instead of punching the bill', async () => {
    show(table('T1', session({ waitingCount: 1 })));
    const order = { id: 'o1', groupId: 'g1', status: 'READY' } as TableOrder;
    renderBoard([order]);
    fireEvent.click(await screen.findByRole('button', { name: 'Accept & KOT' }));
    expect(onAction).toHaveBeenCalledWith('kot', order);
    expect(kot.punch).not.toHaveBeenCalled();
  });

  it('opens the table to check a payment the guest says they made', async () => {
    show(table('T1', session({ purchaseId: null, billStatus: null, waitingCount: 1 })));
    renderBoard([{ ...phoneOrder, status: 'CUSTOMER_SAYS_PAID' }]);
    fireEvent.click(await screen.findByRole('button', { name: 'Check payment' }));
    expect(where()).toBe('/dashboard/cafe-orders?tableId=t1&guest=g1');
    expect(screen.getByRole('group', { name: 'Check payment for order 7' })).toBeTruthy();
    expect(onAction).not.toHaveBeenCalled();
  });

  it('opens the table when the queue has not loaded the order the board counts', async () => {
    show(table('T1', session({ purchaseId: null, billStatus: null, waitingCount: 1 })));
    renderBoard();
    fireEvent.click(await screen.findByRole('button', { name: 'Accept & KOT' }));
    expect(where()).toBe('/dashboard/cafe-orders?tableId=t1&guest=g1');
    expect(screen.getByRole('dialog', { name: 'Order for T1' })).toBeTruthy();
    expect(kot.punch).not.toHaveBeenCalled();
  });

  it('takes payment on a phone order that has no bill yet', async () => {
    show(table('T1', session({ purchaseId: null, billStatus: null, waitingCount: 1 })));
    const order = { id: 'o1', groupId: 'g1', status: 'READY', balance: 924 } as TableOrder;
    renderBoard([order]);
    await menu('Pay ₹924');
    expect(onAction).toHaveBeenCalledWith('pay', order);
    expect(cart.updateStatus).not.toHaveBeenCalled();
  });

  it('pays a pay-first order nobody has paid from the main button', async () => {
    show(table('T1', session({ purchaseId: null, billStatus: null, waitingCount: 1 })));
    const order = { id: 'o1', groupId: 'g1', status: 'AWAITING_PAYMENT', balance: 924 };
    renderBoard([order as TableOrder]);
    fireEvent.click(await screen.findByRole('button', { name: 'Pay ₹924' }));
    expect(onAction).toHaveBeenCalledWith('pay', order);
  });

  it('opens the order panel on a guest who has no bill to change, from the guest block', async () => {
    show(
      table('T1', session({ purchaseId: null, billStatus: null, amountDue: 0, amountPaid: 150 })),
    );
    renderBoard();
    // The name opens the Guest sheet now (I4); the rest of the block opens the guest.
    fireEvent.click(await screen.findByText('Food:'));
    expect(where()).toBe('/dashboard/cafe-orders?tableId=t1&guest=g1');
    // One customer a table: dishes go on this guest's bill, as Add items did (H1).
    expect(screen.getByText('Sell T1 bill none visit t1:0')).toBeTruthy();
    expect(screen.queryByText(/^Locked:/)).toBeNull();
  });

  it('opens the guest from a tap anywhere on the card but its buttons (H7)', async () => {
    renderBoard();
    const card = await screen.findByRole('group', { name: 'T1' });
    fireEvent.click(within(card).getByText('Food:'));
    expect(where()).toBe(ORDER_T1);
  });

  it('opens the bill in the order panel from the guest block, as the header does', async () => {
    renderBoard();
    fireEvent.click(await screen.findByText('Bill:'));
    expect(where()).toBe(ORDER_T1);
  });

  it("changes the bill's customer from the menu", async () => {
    cart.add.mockResolvedValue({});
    renderBoard();
    await menu('Edit');
    fireEvent.change(screen.getByLabelText('Customer name'), { target: { value: 'Indal ji' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() =>
      expect(cart.add).toHaveBeenCalledWith({
        businessType: 'cafe',
        purchaseId: 'p1',
        items: [],
        customerName: 'Indal ji',
      }),
    );
  });

  it('leaves the bill alone when Save is pressed with the name unchanged', async () => {
    renderBoard();
    await menu('Edit');
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(screen.queryByLabelText('Customer name')).toBeNull());
    expect(cart.add).not.toHaveBeenCalled();
  });

  it('will not save an emptied customer name', async () => {
    renderBoard();
    await menu('Edit');
    fireEvent.change(screen.getByLabelText('Customer name'), { target: { value: ' ' } });
    expect((screen.getByRole('button', { name: 'Save' }) as HTMLButtonElement).disabled).toBe(true);
  });

  it('keeps printing after one ticket fails, and says it was sent', async () => {
    show(table('T1', session({ amountDue: 0, amountPaid: 150, unsentCount: 2 })));
    kot.punch.mockResolvedValue([{ kotId: 'k1' }, { kotId: 'k2' }]);
    print.kot.mockRejectedValueOnce(new Error('printer offline'));
    renderBoard();
    fireEvent.click(await screen.findByRole('button', { name: 'KOT' }));
    await waitFor(() => expect(print.bill).toHaveBeenCalledWith('p1'));
    expect(print.kot).toHaveBeenCalledWith('k2');
    expect(notify.error).toHaveBeenCalledWith(
      'T1: Sent but not printed: open the bill and reprint the ticket.',
    );
  });

  it('opens the order panel for a free table', async () => {
    renderBoard();
    fireEvent.click(await screen.findByRole('button', { name: 'T2, Free' }));
    expect(where()).toBe('/dashboard/cafe-orders?tableId=t2');
    expect(screen.getByRole('dialog', { name: 'Order for T2' })).toBeTruthy();
  });

  it('opens the checkout of a bill whose payment was started', async () => {
    show(table('T1', session({ billStatus: 'PENDING' })));
    renderBoard();
    fireEvent.click(await screen.findByRole('button', { name: 'T1, only payment left' }));
    expect(where()).toBe('/checkout/t1/p1');
    expect(screen.queryByRole('dialog', { name: 'Order for T1' })).toBeNull();
  });

  it("the table's own tap opens the guest who needs the cashier most", async () => {
    showMany(
      table(
        'T1',
        session(),
        session({ groupId: 'g2', purchaseId: null, billStatus: null, waitingCount: 1 }),
      ),
    );
    renderBoard();
    fireEvent.click(await screen.findByRole('button', { name: 'T1, needs you' }));
    expect(where()).toBe('/dashboard/cafe-orders?tableId=t1&guest=g2');
  });
  it('filters by state with counts, and keeps the choice in the address (H4)', async () => {
    renderBoard([], [], '/dashboard/cafe-orders');
    await screen.findByRole('button', { name: 'All 2' });
    expect(
      within(screen.getByRole('group', { name: 'Show tables' }))
        .getAllByRole('button')
        .map((b) => b.textContent),
    ).toEqual(['All 2', 'Needs you 0', 'In kitchen 1', 'To pay 1', 'Paid 0', 'Free 1']);
    fireEvent.click(screen.getByRole('button', { name: 'Free 1' }));
    expect(where()).toBe('/dashboard/cafe-orders?show=free');
    expect(screen.getByRole('button', { name: 'T2, Free' })).toBeTruthy();
    expect(screen.queryByRole('group', { name: 'T1' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Needs you 0' }));
    expect(await screen.findByText('No tables need you')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Show all tables' }));
    expect(where()).toBe('/dashboard/cafe-orders');
    expect(screen.getByRole('group', { name: 'T1' })).toBeTruthy();
  });

  it('Phone only narrows every filter to tables with a phone guest, from the address too', async () => {
    show(
      table('T1', session()),
      table(
        'T5',
        session({
          groupId: 'g5',
          purchaseId: null,
          billStatus: null,
          waitingCount: 1,
          phoneOrderCount: 1,
        }),
      ),
      table('T2'),
    );
    renderBoard([], [], '/dashboard/cafe-orders?show=needs&phone=1');
    expect(await screen.findByRole('group', { name: 'T5' })).toBeTruthy();
    expect(screen.queryByRole('group', { name: 'T1' })).toBeNull();
    const phone = screen.getByRole('button', { name: 'Phone only' });
    expect(phone.getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByRole('button', { name: 'All 1' })).toBeTruthy();
    fireEvent.click(phone);
    expect(where()).toBe('/dashboard/cafe-orders?show=needs');
    expect(screen.getByRole('button', { name: 'All 3' })).toBeTruthy();
  });

  it('the bell turns the sound for new phone orders on and off (H6)', async () => {
    const onSoundChange = vi.fn();
    renderBoard([], [], '/', { soundOn: false, onSoundChange });
    const bell = await screen.findByRole('button', { name: 'Sound for new phone orders: off' });
    expect(bell.getAttribute('aria-pressed')).toBe('false');
    fireEvent.click(bell);
    expect(onSoundChange).toHaveBeenCalledWith(true);
  });
  it('adds up what is still to collect', async () => {
    show(
      table('T1', session({ amountDue: 3978 })),
      table('T2', session({ groupId: 'g2', amountDue: 360 })),
      table('T3', session({ groupId: 'g3', amountDue: 0 })),
    );
    renderBoard();
    expect(await screen.findByText('₹4,338 to collect')).toBeTruthy();
  });

  it('says so when the tables did not load', async () => {
    api.board.mockRejectedValue(new Error('No internet'));
    renderBoard();
    expect(await screen.findByText('No internet')).toBeTruthy();
    expect(screen.queryByText('No tables yet')).toBeNull();
  });
});

describe('plain status on every table (cafe-dine-in-ux Part F)', () => {
  // A server with the Served step: every count is sent.
  const now = (over: Partial<BoardSession> = {}) =>
    session({
      itemCount: 8,
      unsentCount: 0,
      cookingCount: 0,
      inKitchenCount: 0,
      phoneOrderCount: 0,
      ...over,
    });
  beforeEach(() => {
    orders.served.mockResolvedValue({ groupId: 'g1', servedAt: 'x', rounds: 1, orders: 0 });
    orders.notServed.mockResolvedValue({ groupId: 'g1', servedAt: null, rounds: 1, orders: 0 });
  });
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
    screens.length = 0;
  });

  it('a counter bill in the kitchen: Food and Bill in words, Pay with Served beside it', async () => {
    show(table('T1', now({ inKitchenCount: 1 })));
    renderBoard();
    const card = within(await screen.findByRole('group', { name: 'T1' }));
    expect(card.getByText('Food:').parentElement?.textContent).toBe('Food: In kitchen');
    expect(card.getByText('Bill:').parentElement?.textContent).toBe('Bill: ₹924 unpaid');
    expect(card.queryByText('Phone')).toBeNull();
    // No state word beside the name: the colour and the two lines say it.
    expect(card.getByRole('button', { name: 'T1, only payment left' }).textContent).toBe('T1');
    expect(card.getByRole('button', { name: 'Pay ₹924' })).toBeTruthy();
    fireEvent.click(card.getByRole('button', { name: 'Served, T1, Rahul' }));
    await waitFor(() => expect(orders.served).toHaveBeenCalledWith('g1', expect.any(String)));
    expect(notify.success).toHaveBeenCalledWith('T1 served');
    // The board is read again so the card says Served.
    await waitFor(() => expect(api.board.mock.calls.length).toBeGreaterThan(1));
  });

  it('a phone guest carries the Phone mark', async () => {
    show(table('T6', now({ phoneOrderCount: 1, cookingCount: 1, inKitchenCount: 1 })));
    renderBoard();
    const card = within(await screen.findByRole('group', { name: 'T6' }));
    expect(card.getByText('Phone')).toBeTruthy();
    expect(card.getByText('Phone').className).toContain(productChrome.cafeTablePhone);
  });

  it('paid and in the kitchen: Served is the main button and Free table is in the sheet (F4, F5)', async () => {
    show(
      table(
        'T9',
        now({
          purchaseId: null,
          billStatus: null,
          amountDue: 0,
          amountPaid: 350,
          paidOnly: true,
          cookingCount: 1,
          inKitchenCount: 1,
          phoneOrderCount: 1,
        }),
      ),
    );
    renderBoard();
    const card = within(await screen.findByRole('group', { name: 'T9' }));
    expect(card.getByText('Paid ✓ ₹350')).toBeTruthy();
    expect(card.queryByRole('button', { name: 'Free table' })).toBeNull();
    fireEvent.click(card.getByRole('button', { name: 'Served' }));
    await waitFor(() => expect(orders.served).toHaveBeenCalledTimes(1));
    fireEvent.click(card.getByRole('button', { name: 'Guest: Rahul, phone order, T9' }));
    expect(
      within(await screen.findByRole('dialog')).getByRole('button', { name: 'Free table' }),
    ).toBeTruthy();
  });

  it('served: Pay only, and Not served yet in the sheet takes it back', async () => {
    show(table('T2', now({ servedAt: '2026-12-31T10:00:00Z' })));
    renderBoard();
    const card = within(await screen.findByRole('group', { name: 'T2' }));
    expect(card.getByText('Food:').parentElement?.textContent).toBe('Food: Served');
    expect(card.queryByRole('button', { name: /^Served/ })).toBeNull();
    await menu('Not served yet');
    await waitFor(() => expect(orders.notServed).toHaveBeenCalledWith('g1', expect.any(String)));
    expect(notify.success).toHaveBeenCalledWith('T2: food is in the kitchen again');
  });

  it('a failed Served says why and keeps the card as it was', async () => {
    show(table('T1', now({ inKitchenCount: 1 })));
    orders.served.mockRejectedValue(Object.assign(new Error('No internet'), { status: 0 }));
    renderBoard();
    fireEvent.click(await screen.findByRole('button', { name: 'Served, T1, Rahul' }));
    await waitFor(() => expect(notify.error).toHaveBeenCalledWith('No internet'));
    // A retry of a press the server may have seen goes with the same key.
    fireEvent.click(screen.getByRole('button', { name: 'Served, T1, Rahul' }));
    await waitFor(() => expect(orders.served).toHaveBeenCalledTimes(2));
    expect(orders.served.mock.calls[1][1]).toBe(orders.served.mock.calls[0][1]);
  });

  it('shows the colour key above the grid while a table is taken, and hides it on request (F7)', async () => {
    const onHideKey = vi.fn();
    renderBoard([], [], '/', { keyShown: true, onHideKey });
    const key = await screen.findByRole('note', { name: 'What the colours mean' });
    expect(key.textContent).toContain('Red: needs you');
    expect(key.textContent).toContain('Green: only payment left');
    fireEvent.click(within(key).getByRole('button', { name: 'Hide' }));
    expect(onHideKey).toHaveBeenCalled();
  });

  it('the order panel says where the food is, with Served while it is in the kitchen (F-R4)', async () => {
    show(table('T1', now({ inKitchenCount: 1 })), table('T2'));
    renderBoard([], [], ORDER_T1);
    const panel = within(await screen.findByRole('dialog', { name: 'Order for T1' }));
    expect(panel.getByText('Food:').parentElement?.textContent).toBe('Food: In kitchen');
    fireEvent.click(panel.getByRole('button', { name: 'Served' }));
    await waitFor(() => expect(orders.served).toHaveBeenCalledWith('g1', expect.any(String)));
    await waitFor(() => expect(notify.success).toHaveBeenCalledWith('T1 served'));
  });

  it('the order panel has no Served once the food is served, nor for an older server', async () => {
    show(table('T1', now()));
    renderBoard([], [], ORDER_T1);
    const panel = within(await screen.findByRole('dialog', { name: 'Order for T1' }));
    expect(panel.getByText('Food:').parentElement?.textContent).toBe('Food: Served');
    expect(panel.queryByRole('button', { name: 'Served' })).toBeNull();
    cleanup();
    show(table('T1', session({ cookingCount: 1 })));
    renderBoard([], [], ORDER_T1);
    const old = within(await screen.findByRole('dialog', { name: 'Order for T1' }));
    expect(old.getByText('Food:').parentElement?.textContent).toBe('Food: In kitchen');
    expect(old.queryByRole('button', { name: 'Served' })).toBeNull();
  });
});

describe('the order panel over the board (cafe-dine-in-ux Part E)', () => {
  beforeEach(() => {
    show(table('T1', session()), table('T2'));
  });
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
    screens.length = 0;
  });
  const panel = (name = 'T1') => screen.queryByRole('dialog', { name: `Order for ${name}` });
  const press = (name: string) => fireEvent.click(screen.getByRole('button', { name }));

  it('a tap on a card opens the bill in the panel: same page, the table in the address (E1, E4)', async () => {
    renderBoard([], [], '/dashboard/cafe-orders');
    fireEvent.click(await screen.findByRole('button', { name: 'T1, only payment left' }));
    expect(where()).toBe(ORDER_T1);
    expect(panel()).toBeTruthy();
    expect(screen.getByText('Sell T1 bill p1 visit t1:0')).toBeTruthy();
    expect(screens[0].table).toEqual({ tableId: 't1', tableName: 'T1', multiple: false });
    // The board stays under it.
    expect(screen.getByRole('button', { name: 'T2, Free' })).toBeTruthy();
  });

  it('closing steps back to the board entry, reads the board again and returns the focus (E3, E5)', async () => {
    renderBoard([], [], '/dashboard/cafe-orders');
    const tile = await screen.findByRole('button', { name: 'T2, Free' });
    fireEvent.click(tile);
    expect(panel('T2')).toBeTruthy();
    const reads = api.board.mock.calls.length;
    press('Leave table');
    await waitFor(() => expect(panel('T2')).toBeNull());
    expect(where()).toBe('/dashboard/cafe-orders');
    expect(document.activeElement).toBe(tile);
    await waitFor(() => expect(api.board.mock.calls.length).toBeGreaterThan(reads));
    // One entry was added and taken away: Forward opens the panel again, so Back had closed it.
    go(1);
    await waitFor(() => expect(panel('T2')).toBeTruthy());
  });

  it("the browser's Back closes the panel", async () => {
    renderBoard([], [], '/dashboard/cafe-orders');
    const tile = await screen.findByRole('button', { name: 'T2, Free' });
    fireEvent.click(tile);
    go(-1);
    await waitFor(() => expect(panel('T2')).toBeNull());
    expect(where()).toBe('/dashboard/cafe-orders');
    expect(document.activeElement).toBe(tile);
  });

  it('a reload with the panel open opens it again, in the shape of the screen while the board loads', async () => {
    let answer!: (board: unknown) => void;
    api.board.mockReturnValue(new Promise((resolve) => (answer = resolve)));
    renderBoard([], [], ORDER_T1);
    expect(screen.getByRole('status', { name: 'Opening the table' })).toBeTruthy();
    expect(screens).toHaveLength(0);
    answer({ multipleCustomers: true, tables: [table('T1', session()), table('T2')] });
    expect(await screen.findByText('Sell T1 bill p1 visit t1:0')).toBeTruthy();
    expect(screens[0].table).toEqual({ tableId: 't1', tableName: 'T1', multiple: true });
    // Not opened by a tap in this history: closing replaces the address instead of stepping back.
    press('Leave table');
    await waitFor(() => expect(panel()).toBeNull());
    expect(where()).toBe('/dashboard/cafe-orders');
  });

  it('can be closed while the board is still loading', async () => {
    api.board.mockReturnValue(new Promise(() => undefined));
    renderBoard([], [], ORDER_T1);
    press('Tables');
    await waitFor(() => expect(where()).toBe('/dashboard/cafe-orders'));
    expect(screen.queryByRole('status', { name: 'Opening the table' })).toBeNull();
  });

  it("keeps the new bill's id in the address without a new screen or a new history entry", async () => {
    renderBoard([], [], '/dashboard/cafe-orders');
    fireEvent.click(await screen.findByRole('button', { name: 'T2, Free' }));
    press('First item');
    await waitFor(() => expect(where()).toBe('/dashboard/cafe-orders?tableId=t2&purchaseId=new1'));
    expect(new Set(screens.map((s) => s.visit))).toEqual(new Set(['t2:0']));
    press('Leave table');
    await waitFor(() => expect(where()).toBe('/dashboard/cafe-orders'));
  });

  it('New bill is a fresh screen at the same table, with no bill in the address', async () => {
    showMany(table('T1', session()), table('T2'));
    renderBoard([], [], '/dashboard/cafe-orders');
    fireEvent.click(await screen.findByRole('button', { name: 'T1, only payment left' }));
    press('Another bill');
    await waitFor(() => expect(where()).toBe('/dashboard/cafe-orders?tableId=t1'));
    expect(screen.getByText('Sell T1 bill none visit t1:1')).toBeTruthy();
    press('Leave table');
    await waitFor(() => expect(where()).toBe('/dashboard/cafe-orders'));
  });

  it('reads the board again when saves land after the panel was closed', async () => {
    renderBoard([], [], '/dashboard/cafe-orders');
    fireEvent.click(await screen.findByRole('button', { name: 'T2, Free' }));
    const reads = api.board.mock.calls.length;
    press('Saves landed');
    await waitFor(() => expect(api.board.mock.calls.length).toBeGreaterThan(reads));
  });

  it('drops an address that names a table the board does not have', async () => {
    renderBoard([], [], '/dashboard/cafe-orders?tableId=gone');
    await waitFor(() => expect(where()).toBe('/dashboard/cafe-orders'));
    expect(notify.error).toHaveBeenCalledWith('That table is not on the board.');
    expect(screens).toHaveLength(0);
  });
});

describe('one screen for every table (cafe-dine-in-ux Part H)', () => {
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
    screens.length = 0;
  });
  const press = (name: string) => fireEvent.click(screen.getByRole('button', { name }));
  const sneha = session({
    groupId: 'g1',
    customerName: 'Sneha',
    purchaseId: null,
    billStatus: null,
    waitingCount: 1,
    phoneOrderCount: 1,
  });
  const vikram = session({
    groupId: 'g2',
    customerName: 'Vikram',
    purchaseId: null,
    billStatus: null,
    amountDue: 0,
    amountPaid: 300,
    paidOnly: true,
    inKitchenCount: 1,
    itemCount: 1,
    phoneOrderCount: 1,
  });
  const claim: TableOrder = {
    ...phoneOrder,
    id: 'o1',
    orderNo: 3,
    groupId: 'g1',
    customerName: 'Sneha',
    status: 'CUSTOMER_SAYS_PAID',
    balance: 350,
    amount: 350,
    tableId: 't9',
    tableName: 'T9',
  };
  const prepaid: TableOrder = {
    ...phoneOrder,
    id: 'o2',
    orderNo: 4,
    groupId: 'g2',
    customerName: 'Vikram',
    status: 'SENT',
    paid: 300,
    balance: 0,
    amount: 300,
    purchaseId: 'own2',
    billed: true,
    tableId: 't9',
    tableName: 'T9',
  };
  const t9 = () => ({ ...table('T9', sneha, vikram), id: 't9' });

  it('opens on the tapped guest with a tab per guest and + New guest (H1, H3)', async () => {
    showMany(t9(), table('T11'));
    renderBoard([claim], [prepaid]);
    const vikramBlock = await screen.findByRole('group', { name: 'Guest 2, Vikram' });
    fireEvent.click(within(vikramBlock).getByText('Food:'));
    expect(where()).toBe('/dashboard/cafe-orders?tableId=t9&guest=g2');
    const tabs = screen.getByRole('group', { name: 'Guests at T9' });
    expect(
      within(tabs)
        .getAllByRole('button')
        .map((b) => b.getAttribute('aria-label') ?? b.textContent),
    ).toEqual([
      'Guest 1, Sneha, phone, Waiting for you',
      'Guest 2, Vikram, phone, In kitchen',
      '+ New guest',
    ]);
    expect(
      within(tabs)
        .getByRole('button', { name: /Guest 2, Vikram/ })
        .getAttribute('aria-pressed'),
    ).toBe('true');
    // Vikram's paid phone order, with its own Served (no shared bill to serve it from).
    const order = screen.getByRole('article', { name: 'Phone order 4' });
    fireEvent.click(within(order).getByRole('button', { name: 'Served' }));
    expect(onAction).toHaveBeenCalledWith('delivered', prepaid);
    // A paid guest takes no more dishes on this tab; the reason is on screen.
    expect(
      screen.getByText('Locked: Vikram paid on the phone. For more dishes, use + New guest.'),
    ).toBeTruthy();
  });

  it("switching guests is a fresh screen on that guest; Check payment confirms on Sneha's order", async () => {
    showMany(t9());
    renderBoard([claim], [prepaid], '/dashboard/cafe-orders?tableId=t9&guest=g2');
    fireEvent.click(await screen.findByRole('button', { name: /Guest 1, Sneha/ }));
    expect(where()).toBe('/dashboard/cafe-orders?tableId=t9&guest=g1');
    expect(screen.getByText('Sell T9 bill none visit t9:1')).toBeTruthy();
    const check = screen.getByRole('group', { name: 'Check payment for order 3' });
    expect(within(check).getByText('Did ₹350.00 come in?')).toBeTruthy();
    fireEvent.click(within(check).getByRole('button', { name: 'Cash' }));
    fireEvent.click(within(check).getByRole('button', { name: 'Confirm' }));
    await waitFor(() =>
      expect(guestActions.confirm).toHaveBeenCalledWith(claim, {
        legs: [{ mode: 'CASH', amount: 350 }],
      }),
    );
    fireEvent.click(within(check).getByRole('button', { name: 'Not received' }));
    expect(onAction).toHaveBeenCalledWith('notReceived', claim);
  });

  it('+ New guest opens an empty order beside the others', async () => {
    showMany(t9());
    renderBoard([claim], [prepaid], '/dashboard/cafe-orders?tableId=t9&guest=g1');
    fireEvent.click(await screen.findByRole('button', { name: '+ New guest' }));
    expect(where()).toBe('/dashboard/cafe-orders?tableId=t9');
    expect(screen.getByText('Sell T9 bill none visit t9:1')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'New guest' }).getAttribute('aria-pressed')).toBe(
      'true',
    );
    expect(screen.queryByText(/^Locked:/)).toBeNull();
  });

  it('a waiting phone guest: menu locked until accepted, then the screen opens on the new bill', async () => {
    const meera = session({
      groupId: 'g5',
      customerName: 'Meera',
      purchaseId: null,
      billStatus: null,
      waitingCount: 1,
    });
    const order = { ...phoneOrder, id: 'o5', orderNo: 5, groupId: 'g5', customerName: 'Meera' };
    showMany({ ...table('T5', meera), id: 't5' });
    renderBoard([order], [], '/dashboard/cafe-orders?tableId=t5&guest=g5');
    expect(
      await screen.findByText(
        'Locked: Send the phone order to the kitchen first; then add more dishes here.',
      ),
    ).toBeTruthy();
    const block = screen.getByRole('article', { name: 'Phone order 5' });
    fireEvent.click(within(block).getByRole('button', { name: 'Accept & KOT' }));
    expect(onAction).toHaveBeenCalledWith('kot', order);
    // The accept made Meera's bill: the board says so, and the panel opens on it.
    showMany({
      ...table('T5', { ...meera, purchaseId: 'p5', billStatus: 'CREATED', waitingCount: 0 }),
      id: 't5',
    });
    press('Saves landed');
    await waitFor(() => expect(where()).toBe('/dashboard/cafe-orders?tableId=t5&purchaseId=p5'));
    expect(await screen.findByText('Sell T5 bill p5 visit t5:1')).toBeTruthy();
    expect(screen.queryByText(/^Locked:/)).toBeNull();
  });

  it("More holds Move to another table, Merge and Free table, each the page's own action", async () => {
    const paidGuest = session({
      groupId: 'g2',
      purchaseId: null,
      billStatus: null,
      paidOnly: true,
      amountDue: 0,
      amountPaid: 100,
    });
    const t1 = table('T1', session(), paidGuest);
    showMany(t1);
    const { onFree } = renderBoard([], [], '/dashboard/cafe-orders?tableId=t1&purchaseId=p1');
    press(await screen.findByText('Panel: Move to another table').then((b) => b.textContent ?? ''));
    expect(guestActions.moveTable).toHaveBeenCalledWith(
      expect.objectContaining({ groupId: 'g1' }),
      expect.objectContaining({ id: 't1' }),
    );
    press('Panel: Merge into another guest');
    expect(guestActions.merge).toHaveBeenCalledWith(
      expect.objectContaining({ groupId: 'g1' }),
      expect.objectContaining({ id: 't1' }),
    );
    fireEvent.click(screen.getByRole('button', { name: /^Guest 2, / }));
    press('Panel: Free table');
    fireEvent.click(
      within(await screen.findByRole('dialog', { name: 'Free T1?' })).getByRole('button', {
        name: 'Free table',
      }),
    );
    expect(onFree).toHaveBeenCalledWith('g2');
  });

  it('follows a guest moved to another table', async () => {
    const imran = session({ groupId: 'g7', customerName: 'Imran' });
    showMany({ ...table('T7', imran), id: 't7' }, { ...table('T11'), id: 't11' });
    renderBoard([], [], '/dashboard/cafe-orders?tableId=t7&purchaseId=p1');
    expect(await screen.findByText('Sell T7 bill p1 visit t7:0')).toBeTruthy();
    showMany({ ...table('T7'), id: 't7' }, { ...table('T11', imran), id: 't11' });
    press('Saves landed');
    await waitFor(() => expect(where()).toBe('/dashboard/cafe-orders?tableId=t11&purchaseId=p1'));
    expect(screen.getByRole('dialog', { name: 'Order for T11' })).toBeTruthy();
  });

  it('closes when the last guest leaves the table', async () => {
    showMany({ ...table('T7', session()), id: 't7' });
    renderBoard([], [], '/dashboard/cafe-orders?tableId=t7&purchaseId=p1');
    expect(await screen.findByText('Sell T7 bill p1 visit t7:0')).toBeTruthy();
    showMany({ ...table('T7'), id: 't7' });
    press('Saves landed');
    await waitFor(() => expect(where()).toBe('/dashboard/cafe-orders'));
  });

  it('keeps a rejected phone order that owes money in sight when no table holds its guest', async () => {
    showMany(table('T1'));
    const rejected = {
      ...phoneOrder,
      groupId: 'gone',
      status: 'REJECTED' as const,
      paid: 90,
      balance: -90,
    };
    renderBoard([rejected]);
    const loose = await screen.findByRole('region', { name: 'Phone orders not at a table' });
    fireEvent.click(within(loose).getByRole('button', { name: 'Hand back money' }));
    expect(onAction).toHaveBeenCalledWith('refund', rejected);
  });

  describe('Shop QR (no table yet)', () => {
    const shopQr = (...sessions: BoardSession[]): BoardTable => ({
      id: 'sq',
      name: 'Shop QR',
      active: true,
      shopQr: true,
      sessions,
    });

    it('shows Shop QR guests under their token in their own row, not as a table', async () => {
      showMany(
        table('T1'),
        shopQr(session({ groupId: 'g9', purchaseId: 'p9', tokenNo: '12', customerName: 'Asha' })),
      );
      renderBoard();

      const row = within(await screen.findByRole('region', { name: 'No table yet' }));
      expect(row.getByText('No table yet · 1')).toBeTruthy();
      expect(row.getByRole('group', { name: 'Token 12' })).toBeTruthy();
      expect(row.getByText('Asha')).toBeTruthy();
      // Not a table on the grid, and not a free tile.
      expect(screen.queryByRole('button', { name: 'Shop QR, Free' })).toBeNull();
      expect(screen.getByRole('button', { name: 'T1, Free' })).toBeTruthy();
      // The tables follow under their own heading.
      const tablesRegion = screen.getByRole('region', { name: 'Table orders · 1' });
      expect(within(tablesRegion).getByRole('button', { name: 'T1, Free' })).toBeTruthy();
    });

    it('picks one part at the top, and the state filters count Shop QR guests too', async () => {
      showMany(
        table('T1'),
        table('T2', session({ groupId: 'g2', purchaseId: 'p2' })),
        shopQr(session({ groupId: 'g9', purchaseId: 'p9', tokenNo: '12' })),
      );
      renderBoard();
      const parts = within(await screen.findByRole('group', { name: 'Show part' }));
      expect(parts.getByRole('button', { name: 'No table yet 1' })).toBeTruthy();
      expect(parts.getByRole('button', { name: 'Table orders 2' })).toBeTruthy();
      // To pay: T2 and Token 12 both owe money.
      expect(screen.getByRole('button', { name: 'To pay 2' })).toBeTruthy();

      fireEvent.click(parts.getByRole('button', { name: 'No table yet 1' }));
      expect(where()).toContain('where=noTable');
      expect(screen.getByRole('group', { name: 'Token 12' })).toBeTruthy();
      expect(screen.queryByRole('button', { name: 'T1, Free' })).toBeNull();
      expect(screen.getByRole('button', { name: 'To pay 1' })).toBeTruthy();

      fireEvent.click(parts.getByRole('button', { name: 'Table orders 2' }));
      expect(screen.queryByRole('region', { name: 'No table yet' })).toBeNull();
      expect(screen.getByRole('button', { name: 'T1, Free' })).toBeTruthy();
    });

    it('has no row while nobody waits on the Shop QR', async () => {
      showMany(table('T1'), shopQr());
      renderBoard();
      await screen.findByRole('button', { name: 'T1, Free' });
      expect(screen.queryByRole('region', { name: 'No table yet' })).toBeNull();
      expect(screen.queryByText(/^Table orders/)).toBeNull();
    });

    it('opens the guest alone under their token, with Assign table and no New guest', async () => {
      showMany(
        table('T1'),
        shopQr(
          session({ groupId: 'g9', purchaseId: 'p9', tokenNo: '12' }),
          session({ groupId: 'g8', purchaseId: 'p8', tokenNo: '13' }),
        ),
      );
      renderBoard([], [], '/dashboard/cafe-orders?tableId=sq&purchaseId=p9');

      await waitFor(() => expect(screens.length).toBeGreaterThan(0));
      const last = screens[screens.length - 1] as unknown as {
        table: { tableName: string };
        guestTabs?: unknown;
        moreItems?: { id: string; label: string }[];
      };
      expect(last.table.tableName).toBe('Token 12');
      expect(last.guestTabs).toBeUndefined();
      expect(last.moreItems?.find((m) => m.id === 'move-table')?.label).toBe('Assign table');
    });
  });

  describe('when guests pay', () => {
    const unsent = session({
      unsentCount: 2,
      cookingCount: 0,
      inKitchenCount: 0,
      itemCount: 2,
      amountDue: 300,
    });

    it('pay first: the card pays instead of KOT', async () => {
      api.getSettings.mockResolvedValue({ paymentTiming: 'PAY_FIRST' });
      show(table('T1', unsent));
      renderBoard();
      const card = within(await screen.findByRole('group', { name: 'T1' }));
      expect(await card.findByRole('button', { name: 'Pay ₹300' })).toBeTruthy();
      expect(card.queryByRole('button', { name: 'KOT' })).toBeNull();
    });

    it('any time: KOT stays the main button with Pay beside it', async () => {
      api.getSettings.mockResolvedValue({ paymentTiming: 'PAY_ANY' });
      show(table('T1', unsent));
      renderBoard();
      const card = within(await screen.findByRole('group', { name: 'T1' }));
      expect(await card.findByRole('button', { name: /^Pay ₹300, T1/ })).toBeTruthy();
      expect(card.getByRole('button', { name: 'KOT' })).toBeTruthy();
    });

    it('after eating: KOT alone', async () => {
      api.getSettings.mockResolvedValue({ paymentTiming: 'PAY_LAST' });
      show(table('T1', unsent));
      renderBoard();
      const card = within(await screen.findByRole('group', { name: 'T1' }));
      expect(await card.findByRole('button', { name: 'KOT' })).toBeTruthy();
      expect(card.queryByRole('button', { name: /^Pay ₹/ })).toBeNull();
    });
  });

  it("counts minutes on the server's clock, not the till's", async () => {
    // The till thinks it is 13 h 30 min later than it is (a wrong time zone).
    const real = Date.now;
    Date.now = () => real() + (13 * 60 + 30) * 60_000;
    try {
      const opened = new Date(real() - 5 * 60_000).toISOString();
      api.board.mockResolvedValue({
        multipleCustomers: false,
        serverTime: new Date(real()).toISOString(),
        tables: [table('T1', session({ openedAt: opened }))],
      });
      renderBoard();
      const card = within(await screen.findByRole('group', { name: 'T1' }));
      expect(card.getByText(/^5 min ·$/)).toBeTruthy();
    } finally {
      Date.now = real;
    }
  });
});
