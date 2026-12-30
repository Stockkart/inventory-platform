/** @vitest-environment jsdom */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, useLocation } from 'react-router';
import { Input, productChrome } from '@inventory-platform/ui-kit';
import { TableBoard } from './TableBoard';
import type { TableOrder } from '../types/tableOrders';
import type { BoardSession, BoardTable } from '../types/tables';

const api = vi.hoisted(() => ({ board: vi.fn(), create: vi.fn() }));
const cart = vi.hoisted(() => ({ get: vi.fn(), add: vi.fn(), updateStatus: vi.fn() }));
const kot = vi.hoisted(() => ({ punch: vi.fn() }));
const print = vi.hoisted(() => ({ kot: vi.fn(), bill: vi.fn() }));
const orderApi = vi.hoisted(() => ({ captains: vi.fn(), setCaptain: vi.fn() }));
const onAction = vi.hoisted(() => vi.fn());
const notify = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));

vi.mock('../api/cafe-tables.api', () => ({ cafeTablesApi: api }));
vi.mock('../api/cafe-table-orders.api', () => ({ cafeTableOrdersApi: orderApi }));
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
  tableSellHref: (t: { tableId: string }, bill?: string) => `/sell/${t.tableId}/${bill ?? 'new'}`,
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

function Where() {
  return <output data-testid="where">{useLocation().pathname}</output>;
}

function renderBoard(orders: TableOrder[] = [], cooking: TableOrder[] = []) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <TableBoard
          orders={orders}
          cooking={cooking}
          ordersError={null}
          busy={false}
          printPending={() => false}
          onAction={onAction}
          onMerge={vi.fn()}
          onFree={vi.fn()}
        />
        <Where />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}
const where = () => screen.getByTestId('where').textContent;
const show = (...tables: BoardTable[]) =>
  api.board.mockResolvedValue({ multipleCustomers: false, tables });

describe('TableBoard', () => {
  // A returned mock would run as a teardown.
  beforeEach(() => {
    show(table('T1', session()), table('T2'));
  });
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it('shows a taken table as a card with its customer, time open and amount', async () => {
    show(
      table('T1', session()),
      table('T2'),
      table(
        'T3',
        session({ amountDue: 0, customerName: null, purchaseId: null, billStatus: null }),
      ),
    );
    renderBoard();
    const first = within(await screen.findByRole('group', { name: 'T1' }));
    expect(first.getByRole('button', { name: 'Customer: Rahul' })).toBeTruthy();
    expect(first.getByText(/^\d\d+:\d\d$/)).toBeTruthy();
    expect(first.getByRole('button', { name: 'Take payment ₹924.00' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'T2, Free' }).textContent).toBe('T2');
    const third = within(screen.getByRole('group', { name: 'T3' }));
    expect(third.getByText('Paid')).toBeTruthy();
    expect(third.getByText(/Guest, opened 7:42\sPM/)).toBeTruthy();
  });

  it('shows a table with a waiting or stalled order as needing attention, never as paid', async () => {
    show(
      table('T1', session({ amountDue: 0, waitingCount: 1 })),
      table('T2', session({ amountDue: 0, stalledCount: 1 })),
    );
    renderBoard();
    const waiting = await screen.findByRole('group', { name: 'T1' });
    const stalled = screen.getByRole('group', { name: 'T2' });
    expect(waiting.textContent).toContain('1 new order');
    expect(stalled.textContent).toContain('1 not finished');
    expect(waiting.textContent).not.toContain('Paid');
    expect(stalled.textContent).not.toContain('Paid');
  });

  it('shows when the guest came once the timer is tapped, and hides it again', async () => {
    renderBoard();
    const timer = await screen.findByRole('button', { name: /^\d\d+:\d\d$/ });
    fireEvent.click(timer);
    expect(timer.textContent).toMatch(/came\s.*7:42\s?pm/i);
    fireEvent.click(timer);
    expect(timer.textContent).not.toContain('came');
  });

  it("colours the header with the table's own colour", async () => {
    show({ ...table('T1', session()), color: 'rose' }, table('T3', session()));
    renderBoard();
    const own = await screen.findByRole('button', { name: 'T1' });
    expect(own.className).toContain(productChrome.cafeTableHeadRose);
    expect(screen.getByRole('button', { name: 'T3' }).className).not.toContain(
      productChrome.cafeTableHeadRose,
    );
  });

  it('marks a paid table in green, and only a paid one', async () => {
    show(table('T1', session({ amountDue: 0, amountPaid: 150 })), table('T2', session()));
    renderBoard();
    const paid = await screen.findByRole('button', { name: 'Paid, Rahul' });
    expect(paid.className).toContain(productChrome.cafeTableCardPaid);
    expect(screen.getByRole('button', { name: 'Take payment ₹924.00' }).className).not.toContain(
      productChrome.cafeTableCardPaid,
    );
  });

  it('sets the captain from the employees, or by typing', async () => {
    orderApi.captains.mockResolvedValue(['Asha', 'Ravi']);
    orderApi.setCaptain.mockResolvedValue(undefined);
    show(table('T1', session({ captainName: 'Asha' })), table('T3', session({ groupId: 'g3' })));
    renderBoard();
    expect(await screen.findByRole('button', { name: 'Captain: Asha' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Select captain, Rahul' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Ravi' }));
    await waitFor(() => expect(orderApi.setCaptain).toHaveBeenCalledWith('g3', 'Ravi'));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    fireEvent.click(screen.getByRole('button', { name: 'Select captain, Rahul' }));
    fireEvent.change(screen.getByLabelText('Or type a name'), { target: { value: ' Bhola ' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(orderApi.setCaptain).toHaveBeenLastCalledWith('g3', 'Bhola'));
  });

  it('still takes a typed captain when there is no employee list', async () => {
    orderApi.captains.mockRejectedValue(new Error('offline'));
    orderApi.setCaptain.mockResolvedValue(undefined);
    renderBoard();
    fireEvent.click(await screen.findByRole('button', { name: 'Select captain, Rahul' }));
    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Ravi' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(orderApi.setCaptain).toHaveBeenCalledWith('g1', 'Ravi'));
  });

  it("prints a paid table's bill once, however many orders are on it", async () => {
    show(
      table('T1', session({ purchaseId: null, billStatus: null, amountDue: 0, paidOnly: true })),
    );
    const sent = { groupId: 'g1', status: 'SENT', purchaseId: 'b1', tableBillPaid: true };
    renderBoard([], [{ ...sent, id: 'o1' } as TableOrder, { ...sent, id: 'o2' } as TableOrder]);
    fireEvent.click(await screen.findByRole('button', { name: 'Print T1, Rahul' }));
    await waitFor(() => expect(onAction).toHaveBeenCalledTimes(1));
    expect(onAction).toHaveBeenCalledWith('reprintBill', expect.objectContaining({ id: 'o1' }));
  });

  it('starts payment when the amount is tapped', async () => {
    cart.updateStatus.mockResolvedValue({});
    renderBoard();
    fireEvent.click(await screen.findByRole('button', { name: 'Take payment ₹924.00' }));
    await waitFor(() => expect(where()).toBe('/checkout/t1/p1'));
    expect(cart.updateStatus).toHaveBeenCalledWith({
      purchaseId: 'p1',
      status: 'PENDING',
      paymentMethod: 'CASH',
    });
  });

  it('lists what was ordered on View', async () => {
    cart.get.mockResolvedValue({
      items: [
        { name: 'Veg Momos', quantity: 2, baseQuantity: 2, kotSentQuantity: 2, totalAmount: 120 },
      ],
    });
    renderBoard();
    fireEvent.click(await screen.findByRole('button', { name: 'View T1, Rahul' }));
    const dialog = within(screen.getByRole('dialog'));
    expect(await dialog.findByText(/Veg Momos/)).toBeTruthy();
    expect(dialog.getByText('Sent to kitchen')).toBeTruthy();
    expect(cart.get).toHaveBeenCalledWith('p1');
  });

  it('prints only the ticket for an unpaid bill', async () => {
    kot.punch.mockResolvedValue([{ kotId: 'k1' }]);
    renderBoard();
    fireEvent.click(await screen.findByRole('button', { name: 'Print T1, Rahul' }));
    await waitFor(() => expect(print.kot).toHaveBeenCalledWith('k1'));
    expect(print.bill).not.toHaveBeenCalled();
  });

  it('prints the ticket and the bill for a prepaid one', async () => {
    show(table('T1', session({ amountDue: 0, amountPaid: 150 })));
    kot.punch.mockResolvedValue([{ kotId: 'k1' }]);
    renderBoard();
    fireEvent.click(await screen.findByRole('button', { name: 'Print T1, Rahul' }));
    await waitFor(() => expect(print.bill).toHaveBeenCalledWith('p1'));
    expect(print.kot).toHaveBeenCalledWith('k1');
  });

  it('says there is nothing new when an unpaid bill has all been sent', async () => {
    kot.punch.mockResolvedValue([]);
    renderBoard();
    fireEvent.click(await screen.findByRole('button', { name: 'Print T1, Rahul' }));
    await waitFor(() => expect(notify.error).toHaveBeenCalled());
    expect(print.kot).not.toHaveBeenCalled();
  });

  it('sends a waiting order instead of punching the bill', async () => {
    show(table('T1', session({ waitingCount: 1 })));
    const order = { id: 'o1', groupId: 'g1', status: 'READY' } as TableOrder;
    renderBoard([order]);
    fireEvent.click(await screen.findByRole('button', { name: 'Print T1, Rahul' }));
    expect(onAction).toHaveBeenCalledWith('kot', order);
    expect(kot.punch).not.toHaveBeenCalled();
  });

  it('takes payment on a phone order that has no bill yet', async () => {
    show(table('T1', session({ purchaseId: null, billStatus: null, waitingCount: 1 })));
    const order = { id: 'o1', groupId: 'g1', status: 'READY', balance: 924 } as TableOrder;
    renderBoard([order]);
    fireEvent.click(await screen.findByRole('button', { name: 'Take payment ₹924.00' }));
    expect(onAction).toHaveBeenCalledWith('pay', order);
    expect(cart.updateStatus).not.toHaveBeenCalled();
  });

  it('opens the table from the name or a paid amount when there is no bill to change', async () => {
    show(
      table('T1', session({ purchaseId: null, billStatus: null, amountDue: 0, amountPaid: 150 })),
    );
    renderBoard();
    fireEvent.click(await screen.findByRole('button', { name: 'Customer: Rahul' }));
    fireEvent.click(
      within(await screen.findByRole('region', { name: 'T1' })).getByRole('button', {
        name: 'Close T1',
      }),
    );
    expect(screen.queryByRole('region', { name: 'T1' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Paid, Rahul' }));
    expect(screen.getByRole('region', { name: 'T1' })).toBeTruthy();
  });

  it("changes the bill's customer from the card", async () => {
    cart.add.mockResolvedValue({});
    renderBoard();
    fireEvent.click(await screen.findByRole('button', { name: 'Customer: Rahul' }));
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
    fireEvent.click(await screen.findByRole('button', { name: 'Customer: Rahul' }));
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(screen.queryByLabelText('Customer name')).toBeNull());
    expect(cart.add).not.toHaveBeenCalled();
  });

  it('will not save an emptied customer name', async () => {
    renderBoard();
    fireEvent.click(await screen.findByRole('button', { name: 'Customer: Rahul' }));
    fireEvent.change(screen.getByLabelText('Customer name'), { target: { value: ' ' } });
    expect((screen.getByRole('button', { name: 'Save' }) as HTMLButtonElement).disabled).toBe(true);
  });

  it('keeps printing after one ticket fails, and says it was sent', async () => {
    show(table('T1', session({ amountDue: 0, amountPaid: 150 })));
    kot.punch.mockResolvedValue([{ kotId: 'k1' }, { kotId: 'k2' }]);
    print.kot.mockRejectedValueOnce(new Error('printer offline'));
    renderBoard();
    fireEvent.click(await screen.findByRole('button', { name: 'Print T1, Rahul' }));
    await waitFor(() => expect(print.bill).toHaveBeenCalledWith('p1'));
    expect(print.kot).toHaveBeenCalledWith('k2');
    expect(notify.error).toHaveBeenCalledWith(
      'T1: Sent but not printed: open the bill and reprint the ticket.',
    );
  });

  it('says so when paid orders have nothing left to print', async () => {
    show(table('T1', session({ purchaseId: null, billStatus: null })));
    renderBoard();
    fireEvent.click(await screen.findByRole('button', { name: 'Print T1, Rahul' }));
    await waitFor(() => expect(notify.error).toHaveBeenCalledWith('T1: Nothing left to print.'));
  });

  it('opens Sell for a free table', async () => {
    renderBoard();
    fireEvent.click(await screen.findByRole('button', { name: 'T2, Free' }));
    expect(where()).toBe('/sell/t2/new');
  });

  it('opens the checkout of a bill whose payment was started', async () => {
    show(table('T1', session({ billStatus: 'PENDING' })));
    renderBoard();
    fireEvent.click(await screen.findByRole('button', { name: 'T1' }));
    expect(where()).toBe('/checkout/t1/p1');
  });

  it('opens a panel when the table needs a choice, and gives focus back on close', async () => {
    show(table('T1', session({ waitingCount: 1 })));
    renderBoard();
    const tile = await screen.findByRole('button', { name: 'T1' });
    fireEvent.click(tile);
    const panel = screen.getByRole('region', { name: 'T1' });
    expect(document.activeElement).toBe(panel);
    expect(where()).toBe('/');
    fireEvent.click(screen.getByRole('button', { name: 'Close T1' }));
    expect(screen.queryByRole('region', { name: 'T1' })).toBeNull();
    expect(document.activeElement).toBe(tile);
  });

  it('says which tiles open a panel, and whether it is open', async () => {
    show(table('T1', session({ waitingCount: 1 })), table('T2'));
    renderBoard();
    const tile = await screen.findByRole('button', { name: 'T1' });
    expect(tile.getAttribute('aria-expanded')).toBe('false');
    fireEvent.click(tile);
    expect(tile.getAttribute('aria-expanded')).toBe('true');
    expect(screen.getByRole('button', { name: 'T2, Free' }).hasAttribute('aria-expanded')).toBe(
      false,
    );
  });

  it('filters to the taken tables', async () => {
    renderBoard();
    fireEvent.click(await screen.findByRole('button', { name: 'Taken 1' }));
    expect(screen.queryByRole('button', { name: 'T2, Free' })).toBeNull();
    expect(screen.getByRole('button', { name: 'T1' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'All' }));
    expect(screen.getByRole('button', { name: 'T2, Free' })).toBeTruthy();
  });

  it('adds a table', async () => {
    api.create.mockResolvedValue({});
    renderBoard();
    fireEvent.click(await screen.findByRole('button', { name: 'Add table' }));
    fireEvent.change(screen.getByLabelText(/Table name/), { target: { value: ' T9 ' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(api.create).toHaveBeenCalledWith({ name: 'T9' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  it("keeps the dialog open with the API's message for a name already used", async () => {
    api.create.mockRejectedValue(new Error('A table named T1 already exists'));
    renderBoard();
    fireEvent.click(await screen.findByRole('button', { name: 'Add table' }));
    fireEvent.change(screen.getByLabelText(/Table name/), { target: { value: 'T1' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('A table named T1 already exists')).toBeTruthy();
    expect(screen.getByRole('dialog')).toBeTruthy();
  });

  it('says so when the tables did not load', async () => {
    api.board.mockRejectedValue(new Error('No internet'));
    renderBoard();
    expect(await screen.findByText('No internet')).toBeTruthy();
    expect(screen.queryByText('No tables yet')).toBeNull();
  });
});
