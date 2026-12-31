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
const kitchen = vi.hoisted(() => ({ punch: vi.fn(), print: vi.fn() }));

vi.mock('../api/cafe-kot.api', () => ({ cafeKotApi: { punch: kitchen.punch } }));

vi.mock('../lib/printOrder', () => ({ reprintBill: print.bill, printRound: kitchen.print }));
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
  const at = useLocation();
  return <output data-testid="where">{at.pathname + at.search}</output>;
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
/** Cash, then Confirm with the cash box left blank: the exact amount. */
async function payCash() {
  fireEvent.click(await cash());
  fireEvent.click(await screen.findByRole('button', { name: 'Confirm cash ₹860' }));
}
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
    const sheet = within(await screen.findByRole('dialog', { name: 'Pay · T1 · Rahul' }));
    // The dishes are folded under the amount until asked for.
    expect(sheet.queryByRole('list', { name: 'Items' })).toBeNull();
    const summary = await sheet.findByRole('button', { name: /^4 items/ });
    expect(summary.getAttribute('aria-expanded')).toBe('false');
    fireEvent.click(summary);
    const items = within(sheet.getByRole('list', { name: 'Items' }));
    expect(items.getByText('Veg Thali')).toBeTruthy();
    expect(items.getByText('₹360')).toBeTruthy();
    expect(items.getByText('Pizza')).toBeTruthy();
    expect(items.getByText('Thin crust · no onion')).toBeTruthy();
    expect(summary.getAttribute('aria-expanded')).toBe('true');
    // The bill's ₹860 wins over the board's ₹800.
    expect(sheet.getByText('₹860')).toBeTruthy();
    expect(sheet.queryByText(/800/)).toBeNull();
    expect(sheet.getByRole('button', { name: 'Cash' })).toBeTruthy();
    expect(sheet.getByRole('button', { name: 'Online UPI or card' })).toBeTruthy();
    expect(sheet.getByRole('button', { name: 'Split / Credit ›' })).toBeTruthy();
    expect(sheet.queryByRole('button', { name: 'Cancel' })).toBeNull();
    expect(cart.get).toHaveBeenCalledWith('p1');
  });

  it('shows no cost or profit', async () => {
    open();
    fireEvent.click(await screen.findByRole('button', { name: /^4 items/ }));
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
    await payCash();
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
    await payCash();
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(notify.success).toHaveBeenCalledWith(
      'T1 paid ₹860 · Cash · mark Served when the food is out',
    );
  });

  it('keeps the plain message when the board cannot be read after paying', async () => {
    tablesApi.board.mockRejectedValue(new Error('offline'));
    const { onClose } = open();
    await payCash();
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
    await payCash();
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
    // 1 opens Cash received; Enter there pays the exact amount.
    fireEvent.keyDown(document, { key: '1' });
    const box = await screen.findByLabelText('Cash received');
    await waitFor(() => expect(document.activeElement).toBe(box));
    expect(cart.updateStatus).not.toHaveBeenCalled();
    fireEvent.submit(box.closest('form') as HTMLFormElement);
    await waitFor(() => expect(notify.success).toHaveBeenCalledWith('T1 paid ₹860 · Cash'));
  });

  it('works out the change from the cash received, and will not take too little', async () => {
    const { onClose } = open();
    fireEvent.click(await cash());
    const box = await screen.findByLabelText('Cash received');
    const quick = within(screen.getByRole('group', { name: 'Quick amounts' }));
    expect(quick.getAllByRole('button').map((b) => b.textContent)).toEqual([
      'Exact',
      '₹900',
      '₹1000',
      '₹2000',
    ]);
    fireEvent.click(quick.getByRole('button', { name: '₹1000' }));
    expect((box as HTMLInputElement).value).toBe('1000');
    expect(screen.getByText('Return to guest')).toBeTruthy();
    expect(screen.getByText('₹140')).toBeTruthy();
    fireEvent.change(box, { target: { value: '500' } });
    expect(screen.getByText('Short by')).toBeTruthy();
    expect(screen.getByText('₹360')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Confirm cash ₹860' })).toHaveProperty(
      'disabled',
      true,
    );
    fireEvent.change(box, { target: { value: '1,000' } });
    fireEvent.click(screen.getByRole('button', { name: 'Confirm cash ₹860' }));
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    // The bill takes the bill's amount in cash; the change is only said.
    expect(cart.updateStatus).toHaveBeenLastCalledWith(
      expect.objectContaining({ paymentMethod: 'CASH', cashAmount: 860 }),
    );
    expect(notify.success).toHaveBeenCalledWith('T1 paid ₹860 · Cash · return ₹140');
  });

  it('goes back from Cash received to the two tenders', async () => {
    open();
    fireEvent.click(await cash());
    fireEvent.click(await screen.findByRole('button', { name: 'Back' }));
    expect(await cash()).toBeTruthy();
    expect(screen.queryByLabelText('Cash received')).toBeNull();
    expect(cart.updateStatus).not.toHaveBeenCalled();
  });

  it('ignores other keys, and 1 with Ctrl held', async () => {
    open();
    await cash();
    fireEvent.keyDown(document, { key: '3' });
    fireEvent.keyDown(document, { key: '1', ctrlKey: true });
    expect(cart.updateStatus).not.toHaveBeenCalled();
  });

  it('closes on Esc and on ✕ without touching the bill', async () => {
    const { onClose } = open();
    await cash();
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole('button', { name: 'Close dialog' }));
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
    fireEvent.click(await cash());
    const button = await screen.findByRole('button', { name: 'Confirm cash ₹860' });
    fireEvent.click(button);
    fireEvent.click(button);
    fireEvent.keyDown(document, { key: '1' });
    fireEvent.keyDown(document, { key: '2' });
    await waitFor(() => expect(button).toHaveProperty('disabled', true));
    for (const name of ['Back', 'Split / Credit ›', 'Exact']) {
      expect(screen.getByRole('button', { name })).toHaveProperty('disabled', true);
    }
    expect(screen.getByLabelText('Cash received')).toHaveProperty('disabled', true);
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
    await payCash();
    await waitFor(() => expect(first.onClose).toHaveBeenCalled());
    expect(print.bill).not.toHaveBeenCalled();
    cleanup();
    open();
    expect(await screen.findByLabelText('Print bill')).toHaveProperty('checked', false);
  });

  it('keeps the payment when the bill does not print, and offers to print again', async () => {
    print.bill.mockRejectedValueOnce(new Error('printer offline'));
    const { onClose } = open();
    await payCash();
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
    await payCash();
    expect(await screen.findByText('Not enough stock for Pizza')).toBeTruthy();
    expect(statuses()).toEqual(['PENDING', 'COMPLETED', 'CREATED']);
    expect(onClose).not.toHaveBeenCalled();
    expect(notify.success).not.toHaveBeenCalled();
    expect(print.bill).not.toHaveBeenCalled();
    // The sheet can be used again.
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Confirm cash ₹860' })).toHaveProperty(
        'disabled',
        false,
      ),
    );
  });

  it('leaves a bill PENDING that was PENDING before a failed payment', async () => {
    cart.get.mockResolvedValue(bill({ status: 'PENDING' }));
    cart.updateStatus.mockRejectedValue(new Error('Server is busy'));
    open();
    await payCash();
    expect(await screen.findByText('Server is busy')).toBeTruthy();
    expect(statuses()).toEqual(['COMPLETED']);
  });

  it('does not charge an amount that changed after the sheet opened', async () => {
    cart.updateStatus.mockImplementation(async (call: { status: string }) =>
      bill({ status: call.status, grandTotal: 990 }),
    );
    open();
    await payCash();
    expect(
      await screen.findByText('This bill changed. Check the new total and pay again.'),
    ).toBeTruthy();
    expect(statuses()).toEqual(['PENDING', 'CREATED']);
    expect(notify.success).not.toHaveBeenCalled();
  });

  it('sends unsent items to the kitchen first, takes the payment, then prints KOT and bill as one (I8, I9)', async () => {
    const unsent = bill({
      items: [{ name: 'Tea', quantity: 1, baseQuantity: 1, totalAmount: 860 }],
    });
    cart.get.mockResolvedValue(unsent);
    kitchen.punch.mockResolvedValue([{ kotId: 'k9' }]);
    kitchen.print.mockResolvedValue(undefined);
    const { onClose } = open();
    expect(await screen.findByText('1 new item goes to the kitchen when you pay.')).toBeTruthy();
    fireEvent.click(await cash());
    fireEvent.click(await screen.findByRole('button', { name: 'Send & pay ₹860' }));
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(kitchen.punch).toHaveBeenCalledWith('p1', expect.any(String), 'DINE_IN');
    // One document: the ticket, then the paid bill. The bill is not printed again on its own.
    expect(kitchen.print).toHaveBeenCalledWith('p1', ['k9'], true);
    expect(print.bill).not.toHaveBeenCalled();
    expect(kitchen.print.mock.invocationCallOrder[0]).toBeGreaterThan(
      cart.updateStatus.mock.invocationCallOrder[1],
    );
    // The kitchen has it before the bill is closed.
    expect(kitchen.punch.mock.invocationCallOrder[0]).toBeLessThan(
      cart.updateStatus.mock.invocationCallOrder[0],
    );
    expect(statuses()).toEqual(['PENDING', 'COMPLETED']);
    expect(notify.success).toHaveBeenCalledWith('T1 paid ₹860 · Cash · KOT sent');
  });

  it('takes no payment when the kitchen did not get the items', async () => {
    cart.get.mockResolvedValue(
      bill({ items: [{ name: 'Tea', quantity: 1, baseQuantity: 1, totalAmount: 860 }] }),
    );
    kitchen.punch.mockRejectedValue(new Error('Kitchen is offline'));
    const { onClose } = open();
    fireEvent.click(await screen.findByRole('button', { name: 'Online UPI or card' }));
    expect(
      await screen.findByText(
        'Not sent to the kitchen, so the payment was not taken. Kitchen is offline',
      ),
    ).toBeTruthy();
    expect(cart.updateStatus).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
  });

  it('keeps the payment when the KOT and bill did not print, and prints both again', async () => {
    cart.get.mockResolvedValue(
      bill({ items: [{ name: 'Tea', quantity: 1, baseQuantity: 1, totalAmount: 860 }] }),
    );
    kitchen.punch.mockResolvedValue([{ kotId: 'k9' }]);
    kitchen.print.mockRejectedValueOnce(new Error('no printer')).mockResolvedValueOnce(undefined);
    const { onClose } = open();
    fireEvent.click(await screen.findByRole('button', { name: 'Online UPI or card' }));
    expect(await screen.findByText('Paid. KOT and bill not printed')).toBeTruthy();
    expect(statuses()).toEqual(['PENDING', 'COMPLETED']);
    fireEvent.click(screen.getByRole('button', { name: 'Print again' }));
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(kitchen.print).toHaveBeenLastCalledWith('p1', ['k9'], true);
    expect(kitchen.punch).toHaveBeenCalledTimes(1);
  });

  it('prints the KOT alone when the payment fails after the kitchen got the round', async () => {
    cart.get.mockResolvedValue(
      bill({ items: [{ name: 'Tea', quantity: 1, baseQuantity: 1, totalAmount: 860 }] }),
    );
    kitchen.punch.mockResolvedValue([{ kotId: 'k9' }]);
    kitchen.print.mockResolvedValue(undefined);
    cart.updateStatus.mockImplementation(async (call: { status: string }) => {
      if (call.status === 'COMPLETED') throw new Error('Server said no');
      return bill({ status: call.status });
    });
    open();
    fireEvent.click(await screen.findByRole('button', { name: 'Online UPI or card' }));
    expect(await screen.findByText('Server said no')).toBeTruthy();
    expect(kitchen.print).toHaveBeenCalledWith('p1', ['k9'], false);
  });

  it('prints only the KOT when Print bill is off', async () => {
    window.localStorage.setItem('stockkart.cafe.paySheet.printBill', 'off');
    cart.get.mockResolvedValue(
      bill({ items: [{ name: 'Tea', quantity: 1, baseQuantity: 1, totalAmount: 860 }] }),
    );
    kitchen.punch.mockResolvedValue([{ kotId: 'k9' }]);
    kitchen.print.mockResolvedValue(undefined);
    const { onClose } = open();
    fireEvent.click(await screen.findByRole('button', { name: 'Online UPI or card' }));
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(kitchen.print).toHaveBeenCalledWith('p1', ['k9'], false);
  });

  it('takes no payment on a bill that is already closed', async () => {
    cart.get.mockResolvedValue(bill({ status: 'COMPLETED' }));
    open();
    expect(await screen.findByText('This bill is already closed.')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Cash' })).toHaveProperty('disabled', true);
    fireEvent.keyDown(document, { key: '1' });
    expect(cart.updateStatus).not.toHaveBeenCalled();
  });

  it('opens the payment page for the bill from Split / Credit', async () => {
    open();
    await cash();
    fireEvent.click(screen.getByRole('button', { name: 'Split / Credit ›' }));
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
    fireEvent.click(screen.getByRole('button', { name: 'Close dialog' }));
    expect(onClose).toHaveBeenCalled();
  });

  it('on the counter: named by its token, no board read, Split / Credit opens plain checkout', async () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const onClose = vi.fn();
    render(
      <QueryClientProvider client={client}>
        <MemoryRouter>
          <PaySheet
            counter
            table={{ id: '', name: 'Token 14', active: true, sessions: [] }}
            session={{ ...session, customerName: null, openedAt: '' }}
            multiple={false}
            onClose={onClose}
          />
          <Where />
        </MemoryRouter>
      </QueryClientProvider>,
    );
    expect(await screen.findByRole('dialog', { name: 'Pay · Token 14' })).toBeTruthy();
    fireEvent.click(await screen.findByRole('button', { name: 'Online UPI or card' }));
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(notify.success).toHaveBeenCalledWith('Token 14 paid ₹860 · Online');
    expect(tablesApi.board).not.toHaveBeenCalled();
    cleanup();
    cart.updateStatus.mockClear();
    render(
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter>
          <PaySheet
            counter
            table={{ id: '', name: 'Token 14', active: true, sessions: [] }}
            session={{ ...session, customerName: null, openedAt: '' }}
            multiple={false}
            onClose={vi.fn()}
          />
          <Where />
        </MemoryRouter>
      </QueryClientProvider>,
    );
    await cash();
    fireEvent.click(screen.getByRole('button', { name: 'Split / Credit ›' }));
    await waitFor(() => expect(where()).toBe('/dashboard/checkout?purchaseId=p1'));
  });
});
