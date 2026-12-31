/** @vitest-environment jsdom */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, useLocation } from 'react-router';
import { PaySheet } from './PaySheet';
import type { BoardSession, BoardTable } from '../types/tables';

const cart = vi.hoisted(() => ({ get: vi.fn(), updateStatus: vi.fn() }));
const print = vi.hoisted(() => ({ bill: vi.fn() }));
const notify = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
const tablesApi = vi.hoisted(() => ({ board: vi.fn() }));

vi.mock('../lib/printOrder', () => ({ reprintBill: print.bill }));
vi.mock('../api/cafe-tables.api', () => ({ cafeTablesApi: tablesApi }));
vi.mock('@inventory-platform/session', () => ({ useNotify: notify }));
// The barrel reaches the shop API; the address it builds is tested in core/product.
vi.mock('@inventory-platform/product', () => ({
  cartApi: cart,
  roundMoney: (n: number) => Math.round(n * 100) / 100,
  tableSellHref: () => '/sell',
  tableCheckoutHref: (t: { tableId: string }, bill: string) => `/checkout/${t.tableId}/${bill}`,
}));

const session: BoardSession = {
  groupId: 'g1',
  purchaseId: 'p1',
  billStatus: 'CREATED',
  customerName: 'Rahul',
  openedAt: '2026-12-29T14:12:00Z',
  // The board's number is older than the bill's on purpose.
  amountDue: 800,
  amountPaid: 0,
  waitingCount: 0,
  stalledCount: 0,
  paidOnly: false,
};
const table: BoardTable = { id: 't1', name: 'T1', active: true, sessions: [session] };
const bill = (over: Record<string, unknown> = {}) => ({
  purchaseId: 'p1',
  status: 'CREATED',
  grandTotal: 860,
  totalCost: 300,
  totalProfit: 560,
  items: [
    { name: 'Veg Thali', quantity: 2, baseQuantity: 2, kotSentQuantity: 2, totalAmount: 360 },
    {
      name: 'Pizza',
      quantity: 2,
      baseQuantity: 2,
      kotSentQuantity: 2,
      totalAmount: 500,
      extras: [{ name: 'Thin crust' }],
      note: 'no onion',
      profit: 111,
    },
  ],
  ...over,
});

function Where() {
  return <output data-testid="where">{useLocation().pathname}</output>;
}
const where = () => screen.getByTestId('where').textContent;

function open(onClose = vi.fn()) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const invalidate = vi.spyOn(client, 'invalidateQueries');
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <PaySheet table={table} session={session} multiple={false} onClose={onClose} />
        <Where />
      </MemoryRouter>
    </QueryClientProvider>,
  );
  return { onClose, invalidate };
}
const cash = () => screen.findByRole('button', { name: 'Cash' });
const statuses = () => cart.updateStatus.mock.calls.map(([call]) => call.status);

describe('PaySheet', () => {
  beforeEach(() => {
    cart.get.mockResolvedValue(bill());
    cart.updateStatus.mockImplementation(async (call: { status: string }) =>
      bill({ status: call.status }),
    );
    print.bill.mockResolvedValue(undefined);
    tablesApi.board.mockResolvedValue({ multipleCustomers: true, tables: [] });
  });
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
    window.localStorage.clear();
  });

  it('shows the table and guest, the lines, and the total read from the bill', async () => {
    open();
    const sheet = within(await screen.findByRole('dialog', { name: 'T1 · Rahul' }));
    const items = within(await sheet.findByRole('list', { name: 'Items' }));
    expect(items.getByText('Veg Thali × 2')).toBeTruthy();
    expect(items.getByText('₹360')).toBeTruthy();
    expect(items.getByText('Pizza × 2')).toBeTruthy();
    expect(items.getByText('Thin crust · no onion')).toBeTruthy();
    // The bill's ₹860 wins over the board's ₹800.
    expect(sheet.getByText('₹860')).toBeTruthy();
    expect(sheet.queryByText(/800/)).toBeNull();
    expect(sheet.getByRole('button', { name: 'Cash' })).toBeTruthy();
    expect(sheet.getByRole('button', { name: 'Online UPI or card' })).toBeTruthy();
    expect(sheet.getByRole('button', { name: 'More options' })).toBeTruthy();
    expect(sheet.getByRole('button', { name: 'Cancel' })).toBeTruthy();
    expect(cart.get).toHaveBeenCalledWith('p1');
  });

  it('shows no cost or profit', async () => {
    open();
    await cash();
    const text = screen.getByRole('dialog').textContent ?? '';
    expect(text).not.toMatch(/profit|cost|margin/i);
    expect(text).not.toMatch(/300|560|111/);
  });

  it('starts with focus on Cash', async () => {
    open();
    const button = await cash();
    await waitFor(() => expect(document.activeElement).toBe(button));
  });

  it('pays the whole amount in cash, says so, refreshes the board and prints the bill', async () => {
    const { onClose } = open();
    fireEvent.click(await cash());
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(cart.updateStatus.mock.calls.map(([call]) => call)).toEqual([
      { purchaseId: 'p1', status: 'PENDING', paymentMethod: 'CASH' },
      {
        purchaseId: 'p1',
        status: 'COMPLETED',
        paymentMethod: 'CASH',
        cashAmount: 860,
        onlineAmount: 0,
        creditAmount: 0,
      },
    ]);
    expect(notify.success).toHaveBeenCalledWith('T1 paid ₹860 · Cash');
    // The board is read again at once: it says whether the table is free now (G6).
    expect(tablesApi.board).toHaveBeenCalled();
    expect(print.bill).toHaveBeenCalledWith('p1');
  });

  it('says to mark Served when the guest keeps the table because the food is out (G6)', async () => {
    tablesApi.board.mockResolvedValue({
      multipleCustomers: true,
      tables: [
        { ...table, sessions: [{ ...session, billStatus: 'COMPLETED', paidNotServed: true }] },
      ],
    });
    const { onClose } = open();
    fireEvent.click(await cash());
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(notify.success).toHaveBeenCalledWith(
      'T1 paid ₹860 · Cash · mark Served when the food is out',
    );
  });

  it('keeps the plain message when the board cannot be read after paying', async () => {
    tablesApi.board.mockRejectedValue(new Error('offline'));
    const { onClose } = open();
    fireEvent.click(await cash());
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(notify.success).toHaveBeenCalledWith('T1 paid ₹860 · Cash');
  });

  it('pays online with the whole amount', async () => {
    open();
    fireEvent.click(await screen.findByRole('button', { name: 'Online UPI or card' }));
    await waitFor(() => expect(notify.success).toHaveBeenCalledWith('T1 paid ₹860 · Online'));
    expect(cart.updateStatus).toHaveBeenLastCalledWith(
      expect.objectContaining({ paymentMethod: 'ONLINE', onlineAmount: 860, cashAmount: 0 }),
    );
  });

  it('does not set a bill to PENDING twice when its payment was already started', async () => {
    cart.get.mockResolvedValue(bill({ status: 'PENDING' }));
    open();
    fireEvent.click(await cash());
    await waitFor(() => expect(notify.success).toHaveBeenCalled());
    expect(statuses()).toEqual(['COMPLETED']);
  });

  it('pays with the 1 and 2 keys', async () => {
    open();
    await cash();
    fireEvent.keyDown(document, { key: '2' });
    await waitFor(() => expect(notify.success).toHaveBeenCalledWith('T1 paid ₹860 · Online'));
    cleanup();
    vi.clearAllMocks();
    open();
    await cash();
    fireEvent.keyDown(document, { key: '1' });
    await waitFor(() => expect(notify.success).toHaveBeenCalledWith('T1 paid ₹860 · Cash'));
  });

  it('ignores other keys, and 1 with Ctrl held', async () => {
    open();
    await cash();
    fireEvent.keyDown(document, { key: '3' });
    fireEvent.keyDown(document, { key: '1', ctrlKey: true });
    expect(cart.updateStatus).not.toHaveBeenCalled();
  });

  it('closes on Esc and on Cancel without touching the bill', async () => {
    const { onClose } = open();
    await cash();
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(onClose).toHaveBeenCalledTimes(2);
    expect(cart.updateStatus).not.toHaveBeenCalled();
  });

  it('disables every button while saving and takes a double tap once', async () => {
    let finish: (value: unknown) => void = () => undefined;
    cart.updateStatus.mockImplementation(
      () =>
        new Promise((resolve) => {
          finish = resolve;
        }),
    );
    const { onClose } = open();
    const button = await cash();
    fireEvent.click(button);
    fireEvent.click(button);
    fireEvent.keyDown(document, { key: '1' });
    fireEvent.keyDown(document, { key: '2' });
    await waitFor(() => expect(button).toHaveProperty('disabled', true));
    for (const name of ['Online UPI or card', 'More options', 'Cancel']) {
      expect(screen.getByRole('button', { name })).toHaveProperty('disabled', true);
    }
    expect(screen.getByLabelText('Print bill')).toHaveProperty('disabled', true);
    // Esc does not drop a payment that is being saved.
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(onClose).not.toHaveBeenCalled();
    expect(cart.updateStatus).toHaveBeenCalledTimes(1);
    finish(bill({ status: 'PENDING' }));
    await waitFor(() => expect(cart.updateStatus).toHaveBeenCalledTimes(2));
    finish(bill({ status: 'COMPLETED' }));
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
    expect(statuses()).toEqual(['PENDING', 'COMPLETED']);
    expect(notify.success).toHaveBeenCalledTimes(1);
  });

  it('has Print bill ticked at first, and remembers it switched off on this device', async () => {
    const first = open();
    const tick = await screen.findByLabelText('Print bill');
    expect(tick).toHaveProperty('checked', true);
    fireEvent.click(tick);
    fireEvent.click(await cash());
    await waitFor(() => expect(first.onClose).toHaveBeenCalled());
    expect(print.bill).not.toHaveBeenCalled();
    cleanup();
    open();
    expect(await screen.findByLabelText('Print bill')).toHaveProperty('checked', false);
  });

  it('keeps the payment when the bill does not print, and offers to print again', async () => {
    print.bill.mockRejectedValueOnce(new Error('printer offline'));
    const { onClose } = open();
    fireEvent.click(await cash());
    expect(await screen.findByText('Paid. Bill not printed')).toBeTruthy();
    expect(notify.success).toHaveBeenCalledWith('T1 paid ₹860 · Cash');
    expect(onClose).not.toHaveBeenCalled();
    // Paid stays paid: the bill is never set back.
    expect(statuses()).toEqual(['PENDING', 'COMPLETED']);
    fireEvent.click(screen.getByRole('button', { name: 'Print again' }));
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(print.bill).toHaveBeenCalledTimes(2);
    expect(statuses()).toEqual(['PENDING', 'COMPLETED']);
  });

  it("stays open with the server's message when the payment fails, and reopens the bill", async () => {
    cart.updateStatus.mockImplementation(async (call: { status: string }) => {
      if (call.status === 'COMPLETED') throw new Error('Not enough stock for Pizza');
      return bill({ status: call.status });
    });
    const { onClose } = open();
    fireEvent.click(await cash());
    expect(await screen.findByText('Not enough stock for Pizza')).toBeTruthy();
    expect(statuses()).toEqual(['PENDING', 'COMPLETED', 'CREATED']);
    expect(onClose).not.toHaveBeenCalled();
    expect(notify.success).not.toHaveBeenCalled();
    expect(print.bill).not.toHaveBeenCalled();
    // The sheet can be used again.
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Cash' })).toHaveProperty('disabled', false),
    );
  });

  it('leaves a bill PENDING that was PENDING before a failed payment', async () => {
    cart.get.mockResolvedValue(bill({ status: 'PENDING' }));
    cart.updateStatus.mockRejectedValue(new Error('Server is busy'));
    open();
    fireEvent.click(await cash());
    expect(await screen.findByText('Server is busy')).toBeTruthy();
    expect(statuses()).toEqual(['COMPLETED']);
  });

  it('does not charge an amount that changed after the sheet opened', async () => {
    cart.updateStatus.mockImplementation(async (call: { status: string }) =>
      bill({ status: call.status, grandTotal: 990 }),
    );
    open();
    fireEvent.click(await cash());
    expect(
      await screen.findByText('This bill changed. Check the new total and pay again.'),
    ).toBeTruthy();
    expect(statuses()).toEqual(['PENDING', 'CREATED']);
    expect(notify.success).not.toHaveBeenCalled();
  });

  it('says so when items are not sent to the kitchen yet', async () => {
    cart.get.mockResolvedValue(
      bill({ items: [{ name: 'Tea', quantity: 1, baseQuantity: 1, totalAmount: 860 }] }),
    );
    open();
    expect(await screen.findByText('1 item is not sent to the kitchen yet.')).toBeTruthy();
  });

  it('takes no payment on a bill that is already closed', async () => {
    cart.get.mockResolvedValue(bill({ status: 'COMPLETED' }));
    open();
    expect(await screen.findByText('This bill is already closed.')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Cash' })).toHaveProperty('disabled', true);
    fireEvent.keyDown(document, { key: '1' });
    expect(cart.updateStatus).not.toHaveBeenCalled();
  });

  it('opens the payment page for the bill from More options', async () => {
    open();
    await cash();
    fireEvent.click(screen.getByRole('button', { name: 'More options' }));
    await waitFor(() => expect(where()).toBe('/checkout/t1/p1'));
    expect(cart.updateStatus.mock.calls.map(([call]) => call)).toEqual([
      { purchaseId: 'p1', status: 'PENDING', paymentMethod: 'CASH' },
    ]);
  });

  it('says so when the bill did not load, and can still be closed', async () => {
    cart.get.mockRejectedValue(new Error('Bill not found'));
    const { onClose } = open();
    expect(await screen.findByText('Bill not found')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Cash' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(onClose).toHaveBeenCalled();
  });
});
