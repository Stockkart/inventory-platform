/** @vitest-environment jsdom */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ReactNode } from 'react';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, useLocation } from 'react-router';
import { Button } from '@inventory-platform/ui-kit';
import { CafeOrdersPage, meta } from './CafeOrdersPage';
import type { TableGroup, TableOrder } from '../types/tableOrders';
import type { BoardSession } from '../types/tables';

const api = vi.hoisted(() => ({
  queue: vi.fn(),
  kitchen: vi.fn(),
  groups: vi.fn(),
  kot: vi.fn(),
  edit: vi.fn(),
  delivered: vi.fn(),
  undoDelivered: vi.fn(),
  mergeGroup: vi.fn(),
  closeGroup: vi.fn(),
  addPayment: vi.fn(),
  reject: vi.fn(),
  moveToTable: vi.fn(),
}));
const tablesApi = vi.hoisted(() => ({ board: vi.fn(), create: vi.fn() }));
const print = vi.hoisted(() => ({ printOrder: vi.fn(), reprintBill: vi.fn() }));
const NotPrintedError = vi.hoisted(() => class extends Error {});
const notify = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
const preload = vi.hoisted(() => vi.fn(async () => undefined));

vi.mock('../api/cafe-table-orders.api', () => ({ cafeTableOrdersApi: api }));
vi.mock('../api/cafe-tables.api', () => ({ cafeTablesApi: tablesApi }));
vi.mock('../lib/printOrder', () => print);
vi.mock('@inventory-platform/product/print', () => ({ NotPrintedError }));
vi.mock('@inventory-platform/session', () => ({ useNotify: notify }));
// The field reaches the shop API; these tests are about the page.
vi.mock('@inventory-platform/product', () => ({
  CustomerBalanceTag: () => null,
  roundMoney: (n: number) => Math.round(n * 100) / 100,
  tableSellHref: () => '/sell',
  tableCheckoutHref: () => '/checkout',
  DINE_IN_PATH: '/dashboard/cafe-orders',
  preloadSellCatalog: preload,
  // The Sell screen of the table, with the slots the board fills (cafe-dine-in-ux H1–H3).
  TableSellScreen: (props: {
    table: { tableName: string };
    orderTop?: ReactNode;
    guestTabs?: ReactNode;
    moreItems?: { id: string; label: string; onSelect: () => void }[];
  }) => (
    <>
      {props.guestTabs}
      {props.orderTop}
      {`Sell ${props.table.tableName}`}
      {(props.moreItems ?? []).map((item) => (
        <Button key={item.id} onClick={item.onSelect}>
          {`Panel: ${item.label}`}
        </Button>
      ))}
    </>
  ),
  cartApi: { updateStatus: vi.fn() },
}));
vi.mock('@inventory-platform/product/cash', () => ({ CashReceivedField: () => null }));

const order: TableOrder = {
  id: 'o1',
  orderNo: 7,
  tableId: 't1',
  tableName: 'Table 1',
  groupId: 'g1',
  status: 'READY',
  customerName: 'Asha',
  customerPhone: '9876543210',
  existingCustomerId: null,
  existingCustomerName: null,
  lines: [
    { sellableRef: 'menu:a', name: 'Cake', quantity: 1, unitPrice: 50, lineTotal: 50, note: null },
  ],
  amount: 50,
  paid: 50,
  balance: 0,
  paidBreakdown: [{ mode: 'CASH', amount: 50 }],
  holdState: 'live',
  rejectReason: null,
  createdAt: '',
  paidClaimedAt: null,
  purchaseId: null,
  kotPending: false,
  soldOut: false,
};

const group = (over: Partial<TableGroup> = {}): TableGroup => ({
  id: 'g1',
  tableId: 't1',
  tableName: 'Table 1',
  customerName: 'Asha',
  customerPhone: '9876543210',
  purchaseId: null,
  openedAt: '2026-12-29T14:12:00Z',
  ...over,
});

const session = (over: Partial<BoardSession> = {}): BoardSession => ({
  groupId: 'g1',
  purchaseId: 'p1',
  billStatus: 'CREATED',
  customerName: 'Asha',
  openedAt: '2026-12-29T14:12:00Z',
  amountDue: 50,
  amountPaid: 0,
  waitingCount: 0,
  stalledCount: 0,
  paidOnly: false,
  ...over,
});
const showTable = (...sessions: BoardSession[]) =>
  tablesApi.board.mockResolvedValue({
    multipleCustomers: true,
    tables: [
      { id: 't1', name: 'Table 1', active: true, sessions },
      { id: 't11', name: 'T11', active: true, sessions: [] },
    ],
  });
/** Asha ordered from her phone; nothing is on a bill yet. */
const phoneGuest = (over: Partial<BoardSession> = {}) =>
  session({ purchaseId: null, billStatus: null, waitingCount: 1, phoneOrderCount: 1, ...over });

function Where() {
  const location = useLocation();
  return <output data-testid="where">{location.pathname + location.search}</output>;
}
const where = () => screen.getByTestId('where').textContent;

/** Asha's guest in the order panel: where every phone order action now lives (H1, H2). */
const ASHA = '/dashboard/cafe-orders?tableId=t1&guest=g1';

function renderPage(at = ASHA) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[at]}>
        <CafeOrdersPage />
        <Where />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}
const BOARD = '/';
/** A button of the order panel, not of the card behind it. */
const panelButton = async (name: string) =>
  within(await screen.findByRole('article', { name: 'Phone order 7' })).getByRole('button', {
    name,
  });
const moreFor = async (orderNo = 7) =>
  fireEvent.click(await screen.findByRole('button', { name: `More for order ${orderNo}` }));

describe('CafeOrdersPage', () => {
  beforeEach(() => {
    api.queue.mockResolvedValue([order]);
    api.kitchen.mockResolvedValue({ cooking: [], delivered: [] });
    api.groups.mockResolvedValue([]);
    showTable(phoneGuest());
    print.reprintBill.mockResolvedValue(undefined);
  });
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  describe('Board options (cafe-dine-in-ux A8, H6)', () => {
    const option = (name: string | RegExp) => {
      fireEvent.click(screen.getByRole('button', { name: 'Board options' }));
      return screen.getByRole('menuitem', { name });
    };
    afterEach(() => window.localStorage.clear());

    it('has no help text or loose switches on the header, and no sound line in the menu', () => {
      renderPage(BOARD);
      expect(screen.queryByText(/Tap a table to sell on it/)).toBeNull();
      expect(screen.queryByRole('checkbox')).toBeNull();
      expect(screen.queryByRole('button', { name: 'Add table' })).toBeNull();
      fireEvent.click(screen.getByRole('button', { name: 'Board options' }));
      expect(screen.getAllByRole('menuitem').map((i) => i.textContent)).toEqual([
        'Add table',
        'Tables & QR',
        'Colour key: On',
      ]);
    });

    it('the bell beside the filters turns the sound for new orders on and off, remembered', async () => {
      renderPage(BOARD);
      fireEvent.click(
        await screen.findByRole('button', { name: 'Sound for new phone orders: off' }),
      );
      expect(window.localStorage.getItem('stockkart.cafe.orderSound')).toBe('on');
      fireEvent.click(screen.getByRole('button', { name: 'Sound for new phone orders: on' }));
      expect(window.localStorage.getItem('stockkart.cafe.orderSound')).toBe('off');
    });

    it('hides and shows the colour key, remembered on the device (F7)', async () => {
      showTable(session());
      renderPage(BOARD);
      expect(await screen.findByRole('note', { name: 'What the colours mean' })).toBeTruthy();
      fireEvent.click(screen.getByRole('button', { name: 'Hide' }));
      expect(screen.queryByRole('note', { name: 'What the colours mean' })).toBeNull();
      expect(window.localStorage.getItem('sk.cafe.boardKeyHidden')).toBe('1');
      fireEvent.click(option('Colour key: Off'));
      expect(screen.getByRole('note', { name: 'What the colours mean' })).toBeTruthy();
      expect(window.localStorage.getItem('sk.cafe.boardKeyHidden')).toBeNull();
    });

    it('adds a table', async () => {
      tablesApi.create.mockResolvedValue({});
      renderPage(BOARD);
      fireEvent.click(option('Add table'));
      fireEvent.change(screen.getByLabelText(/Table name/), { target: { value: ' T9 ' } });
      fireEvent.click(screen.getByRole('button', { name: 'Save' }));
      await waitFor(() => expect(tablesApi.create).toHaveBeenCalledWith({ name: 'T9' }));
      await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
      expect(notify.success).toHaveBeenCalledWith('Table added');
    });

    it("keeps the dialog open with the API's message for a name already used", async () => {
      tablesApi.create.mockRejectedValue(new Error('A table named T1 already exists'));
      renderPage(BOARD);
      fireEvent.click(option('Add table'));
      fireEvent.change(screen.getByLabelText(/Table name/), { target: { value: 'T1' } });
      fireEvent.click(screen.getByRole('button', { name: 'Save' }));
      expect(await screen.findByText('A table named T1 already exists')).toBeTruthy();
      expect(screen.getByRole('dialog')).toBeTruthy();
    });

    it('links to Tables & QR', () => {
      renderPage(BOARD);
      fireEvent.click(option('Tables & QR'));
      expect(where()).toBe('/dashboard/cafe-tables');
    });
  });

  it('has one board: no Tables | Phone orders switch and no phone orders view (H5)', async () => {
    renderPage(BOARD);
    expect(await screen.findByRole('button', { name: 'Needs you 1' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: /^Phone orders/ })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Tables' })).toBeNull();
    expect(screen.queryByRole('heading', { name: 'Phone orders' })).toBeNull();
  });

  it('opens a phone guest from the board in the order panel, phone order on top (H1, H2)', async () => {
    api.kot.mockResolvedValue({ order, tickets: [], purchaseId: 'p1' });
    renderPage(BOARD);
    fireEvent.click(await screen.findByText('Food:'));
    expect(where()).toBe(ASHA);
    const panel = await screen.findByRole('dialog', { name: 'Order for Table 1' });
    const block = await within(panel).findByRole('article', { name: 'Phone order 7' });
    fireEvent.click(within(block).getByRole('button', { name: 'Accept & KOT' }));
    await waitFor(() => expect(api.kot).toHaveBeenCalledWith('o1'));
  });

  it('reads the open sessions only once Move is chosen, and offers the other guests at the table', async () => {
    showTable(phoneGuest(), session({ groupId: 'g2', customerName: 'Ravi' }));
    api.groups.mockResolvedValue([group(), group({ id: 'g2', customerName: 'Ravi' })]);
    renderPage();
    await moreFor();
    expect(api.groups).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('menuitem', { name: 'Move to another guest' }));
    fireEvent.click(await screen.findByLabelText('Into session'));
    expect(await screen.findByRole('option', { name: /Ravi · 9876543210/ })).toBeTruthy();
    expect(screen.queryByRole('option', { name: /Asha/ })).toBeNull();
  });

  it('says the open sessions did not load, not that there are none', async () => {
    showTable(phoneGuest(), session({ groupId: 'g2', customerName: 'Ravi' }));
    api.groups.mockRejectedValue(new Error('No internet'));
    renderPage();
    await moreFor();
    fireEvent.click(screen.getByRole('menuitem', { name: 'Move to another guest' }));
    expect(await screen.findByText('No internet')).toBeTruthy();
    expect(screen.queryByText(/No other open session/)).toBeNull();
  });

  it('prints the KOT and the bill in one press for a paid order', async () => {
    api.kot.mockResolvedValue({ order, tickets: [], purchaseId: 'p1' });
    renderPage();
    fireEvent.click(await panelButton('Accept & KOT'));
    await waitFor(() => expect(print.printOrder).toHaveBeenCalledWith('o1', 7, { bill: true }));
    expect(notify.success).toHaveBeenCalledWith('Table 1 sent to kitchen');
    expect(notify.error).not.toHaveBeenCalled();
  });

  it('still prints the ticket and says so when the bill could not be made', async () => {
    api.kot.mockResolvedValue({
      order,
      tickets: [{ kotId: 'k1' }],
      purchaseId: 'p1',
      billError: 'No stock',
    });
    renderPage();
    fireEvent.click(await panelButton('Accept & KOT'));
    await waitFor(() =>
      expect(notify.error).toHaveBeenCalledWith('Order #7: bill not made. No stock'),
    );
    expect(print.printOrder).toHaveBeenCalledWith('o1', 7, { bill: true });
  });

  it('keeps Print ticket again after the KOT went through but the print failed', async () => {
    api.kot.mockResolvedValue({ order, tickets: [], purchaseId: 'p1' });
    print.printOrder.mockRejectedValueOnce(new Error('printer offline'));
    renderPage();
    fireEvent.click(await panelButton('Accept & KOT'));
    fireEvent.click(await screen.findByRole('button', { name: 'Print ticket again' }));
    await waitFor(() => expect(print.printOrder).toHaveBeenCalledTimes(2));
    expect(api.kot).toHaveBeenCalledTimes(1);
    await waitFor(() =>
      expect(screen.queryByRole('button', { name: 'Print ticket again' })).toBeNull(),
    );
  });

  const ticket = { kotId: 'k1' };
  const unpaid = { ...order, paid: 0, balance: 50 };

  it('prints nothing, and reports no fault, when no item needs a ticket', async () => {
    api.queue.mockResolvedValue([unpaid]);
    api.kot.mockResolvedValue({ order: unpaid, tickets: [], purchaseId: 'p1' });
    renderPage();
    fireEvent.click(await panelButton('Accept & KOT'));
    await waitFor(() => expect(notify.success).toHaveBeenCalledWith('Table 1 sent to kitchen'));
    expect(print.printOrder).not.toHaveBeenCalled();
  });

  it('does not stamp REPRINT on a ticket the printer never got', async () => {
    api.kot.mockResolvedValue({ order, tickets: [ticket], purchaseId: 'p1' });
    print.printOrder.mockRejectedValueOnce(new NotPrintedError('printer offline'));
    renderPage();
    fireEvent.click(await panelButton('Accept & KOT'));
    fireEvent.click(await screen.findByRole('button', { name: 'Print ticket again' }));
    await waitFor(() => expect(print.printOrder).toHaveBeenCalledTimes(2));
    expect(print.printOrder).toHaveBeenLastCalledWith('o1', 7, { bill: true, reprint: false });
  });

  it('stamps REPRINT when retrying an order whose ticket already went out', async () => {
    const failed = { ...order, status: 'SENT' as const, purchaseId: 'p1', kotPending: true };
    api.queue.mockResolvedValue([failed]);
    api.kot.mockResolvedValue({ order: failed, tickets: [ticket], purchaseId: 'p1' });
    renderPage();
    fireEvent.click(await screen.findByRole('button', { name: 'KOT again' }));
    await waitFor(() =>
      expect(print.printOrder).toHaveBeenCalledWith('o1', 7, { bill: true, reprint: true }),
    );
  });

  it('always stamps Reprint KOT', async () => {
    api.queue.mockResolvedValue([]);
    api.kitchen.mockResolvedValue({ cooking: [{ ...order, status: 'SENT' }], delivered: [] });
    showTable(phoneGuest({ waitingCount: 0, paidOnly: true, inKitchenCount: 1 }));
    renderPage();
    await moreFor();
    fireEvent.click(screen.getByRole('menuitem', { name: 'Reprint KOT' }));
    await waitFor(() =>
      expect(print.printOrder).toHaveBeenCalledWith('o1', 7, { bill: false, reprint: true }),
    );
  });

  it('marks a paid phone order served and reprints its bill, as before', async () => {
    const cooking = { ...order, status: 'SENT' as const, purchaseId: 'own1', billed: true };
    api.queue.mockResolvedValue([]);
    api.kitchen.mockResolvedValue({ cooking: [cooking], delivered: [] });
    api.delivered.mockResolvedValue(cooking);
    showTable(phoneGuest({ waitingCount: 0, paidOnly: true, inKitchenCount: 1 }));
    renderPage();
    await moreFor();
    fireEvent.click(screen.getByRole('menuitem', { name: 'Reprint bill' }));
    await waitFor(() => expect(print.reprintBill).toHaveBeenCalledWith('own1'));
    fireEvent.click(screen.getByRole('button', { name: 'Served' }));
    await waitFor(() => expect(api.delivered).toHaveBeenCalledWith('o1'));
    expect(notify.success).toHaveBeenCalledWith('Table 1 served');
  });

  it('can undo served while the table is held', async () => {
    const done = { ...order, status: 'SENT' as const, deliveredAt: '2026-12-29T10:00:00Z' };
    api.queue.mockResolvedValue([]);
    api.kitchen.mockResolvedValue({ cooking: [], delivered: [done] });
    api.undoDelivered.mockResolvedValue(done);
    showTable(phoneGuest({ waitingCount: 0, paidOnly: true }));
    renderPage();
    await moreFor();
    fireEvent.click(screen.getByRole('menuitem', { name: 'Not served yet' }));
    await waitFor(() => expect(api.undoDelivered).toHaveBeenCalledWith('o1'));
    expect(notify.success).toHaveBeenCalledWith('Table 1: food is in the kitchen again');
  });

  it('Check payment: Confirm saves the payment as Add payment does (H2)', async () => {
    const claim = { ...order, status: 'CUSTOMER_SAYS_PAID' as const, paid: 0, balance: 50 };
    api.queue.mockResolvedValue([claim]);
    api.addPayment.mockResolvedValue({ ...claim, status: 'READY', paid: 50, balance: 0 });
    renderPage();
    const check = within(await screen.findByRole('group', { name: 'Check payment for order 7' }));
    fireEvent.click(check.getByRole('button', { name: 'Confirm' }));
    await waitFor(() =>
      expect(api.addPayment).toHaveBeenCalledWith('o1', { legs: [{ mode: 'UPI', amount: 50 }] }),
    );
    expect(notify.success).toHaveBeenCalledWith('Payment confirmed');
  });

  it('Check payment: Not received opens Reject with the reason filled in', async () => {
    const claim = { ...order, status: 'CUSTOMER_SAYS_PAID' as const, paid: 0, balance: 50 };
    api.queue.mockResolvedValue([claim]);
    api.reject.mockResolvedValue({ ...claim, status: 'REJECTED' });
    renderPage();
    fireEvent.click(await screen.findByRole('button', { name: 'Not received' }));
    const dialog = within(await screen.findByRole('dialog', { name: 'Reject order #7' }));
    expect((dialog.getByLabelText('Reason (optional)') as HTMLInputElement).value).toBe(
      'Payment not received',
    );
    fireEvent.click(dialog.getByRole('button', { name: 'Reject order' }));
    await waitFor(() => expect(api.reject).toHaveBeenCalledWith('o1', 'Payment not received'));
  });

  it('Add payment and Reject from the phone block call the same API as before', async () => {
    const unpaidOrder = { ...order, paid: 0, balance: 50, paidBreakdown: [] };
    api.queue.mockResolvedValue([unpaidOrder]);
    api.addPayment.mockResolvedValue(unpaidOrder);
    api.reject.mockResolvedValue(unpaidOrder);
    renderPage();
    fireEvent.click(await screen.findByRole('button', { name: 'Add payment' }));
    fireEvent.click(
      within(await screen.findByRole('dialog', { name: 'Add payment' })).getByRole('button', {
        name: 'Save',
      }),
    );
    await waitFor(() =>
      expect(api.addPayment).toHaveBeenCalledWith('o1', { legs: [{ mode: 'CASH', amount: 50 }] }),
    );
    await moreFor();
    fireEvent.click(screen.getByRole('menuitem', { name: 'Reject' }));
    fireEvent.click(
      within(await screen.findByRole('dialog', { name: 'Reject order #7' })).getByRole('button', {
        name: 'Reject order',
      }),
    );
    await waitFor(() => expect(api.reject).toHaveBeenCalledWith('o1', undefined));
  });

  it('editOrderKeepsExtras', async () => {
    const pizza = (crust: string, name: string) => ({
      sellableRef: `menu:p@~crust=${crust}`,
      name: 'Margherita',
      quantity: 1,
      unitPrice: 250,
      lineTotal: 250,
      note: null,
      extras: [{ name, price: 0 }],
    });
    const withExtras = {
      ...order,
      lines: [pizza('thin', 'Thin crust'), pizza('thick', 'Thick crust')],
    };
    api.queue.mockResolvedValue([withExtras]);
    api.edit.mockResolvedValue(withExtras);
    renderPage();
    fireEvent.click(await screen.findByRole('button', { name: 'Edit' }));
    // Two lines of one dish read apart by their extras.
    fireEvent.change(screen.getByLabelText('Margherita (Thick crust)'), { target: { value: '3' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));
    await waitFor(() =>
      expect(api.edit).toHaveBeenCalledWith('o1', [
        { sellableRef: 'menu:p@~crust=thin', quantity: 1, note: null },
        { sellableRef: 'menu:p@~crust=thick', quantity: 3, note: null },
      ]),
    );
  });

  it('is titled Dine In by the app header only, and opens on the tables', async () => {
    renderPage(BOARD);
    expect(meta()[0]).toEqual({ title: 'Dine In - StockKart' });
    // The shell header names the page; the page does not repeat it.
    expect(screen.queryByRole('heading', { name: 'Dine In' })).toBeNull();
    expect(await screen.findByRole('button', { name: 'T11, Free' })).toBeTruthy();
  });

  it('reads the menu ahead when the board opens, for the first order (cafe-dine-in-ux E7)', () => {
    renderPage(BOARD);
    expect(preload).toHaveBeenCalledTimes(1);
  });

  it('opens the order panel of the table named in the address (E4)', async () => {
    renderPage('/dashboard/cafe-orders?tableId=t11');
    const panel = await screen.findByRole('dialog', { name: 'Order for T11' });
    expect(within(panel).getByText('Sell T11')).toBeTruthy();
  });

  it('never shows a blank or null session in the Move and Merge pickers', async () => {
    showTable(phoneGuest(), session({ groupId: 'g2', customerName: null }));
    api.groups.mockResolvedValue([
      group(),
      group({ id: 'g2', customerName: null, customerPhone: null }),
    ]);
    renderPage();
    const open = [
      async () => {
        await moreFor();
        fireEvent.click(screen.getByRole('menuitem', { name: 'Move to another guest' }));
      },
      async () =>
        fireEvent.click(
          await screen.findByRole('button', { name: 'Panel: Merge into another guest' }),
        ),
    ];
    for (const action of open) {
      await action();
      fireEvent.click(await screen.findByLabelText('Into session'));
      const options = await screen.findAllByRole('option');
      expect(options).toHaveLength(1);
      expect(options[0].textContent).toMatch(/^Guest, opened 7:42\sPM$/);
      fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    }
  });

  it("merges two guests from the panel's More, and shows the API's refusal", async () => {
    showTable(session(), session({ groupId: 'g2', purchaseId: 'p2', customerName: 'Ravi' }));
    api.groups.mockResolvedValue([group(), group({ id: 'g2', customerName: 'Ravi' })]);
    api.mergeGroup.mockRejectedValue(new Error('This session is already closed'));
    renderPage('/dashboard/cafe-orders?tableId=t1&purchaseId=p1');
    fireEvent.click(await screen.findByRole('button', { name: 'Panel: Merge into another guest' }));
    fireEvent.click(await screen.findByLabelText('Into session'));
    fireEvent.click(await screen.findByRole('option', { name: /Ravi/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Merge' }));
    await waitFor(() => expect(api.mergeGroup).toHaveBeenCalledWith('g1', 'g2'));
    await waitFor(() =>
      expect(notify.error).toHaveBeenCalledWith('This session is already closed'),
    );
  });

  it("moves a guest to another table from the panel's More (H3)", async () => {
    showTable(session());
    api.moveToTable.mockResolvedValue(undefined);
    renderPage('/dashboard/cafe-orders?tableId=t1&purchaseId=p1');
    fireEvent.click(await screen.findByRole('button', { name: 'Panel: Move to another table' }));
    const dialog = within(
      await screen.findByRole('dialog', { name: 'Move Asha to another table' }),
    );
    fireEvent.click(dialog.getByLabelText('To table'));
    fireEvent.click(await screen.findByRole('option', { name: 'T11 · Free' }));
    fireEvent.click(dialog.getByRole('button', { name: 'Move' }));
    await waitFor(() => expect(api.moveToTable).toHaveBeenCalledWith('g1', 't11'));
    expect(notify.success).toHaveBeenCalledWith('Asha moved to T11');
  });

  it('closes the session of a phone guest from More: waiting orders are rejected', async () => {
    api.closeGroup.mockResolvedValue(undefined);
    renderPage();
    fireEvent.click(await screen.findByRole('button', { name: 'Panel: Close session' }));
    fireEvent.click(
      within(screen.getByRole('dialog', { name: 'Close session?' })).getByRole('button', {
        name: 'Close session',
      }),
    );
    await waitFor(() => expect(api.closeGroup).toHaveBeenCalledWith('g1'));
  });

  it('frees a table from the card', async () => {
    showTable(session({ purchaseId: null, billStatus: null, amountDue: 0, paidOnly: true }));
    api.queue.mockResolvedValue([]);
    api.closeGroup.mockResolvedValue(undefined);
    renderPage(BOARD);
    // The card's own button (cafe-dine-in-ux A3).
    fireEvent.click(await screen.findByRole('button', { name: 'Free table' }));
    fireEvent.click(
      within(screen.getByRole('dialog', { name: 'Free Table 1?' })).getByRole('button', {
        name: 'Free table',
      }),
    );
    await waitFor(() => expect(api.closeGroup).toHaveBeenCalledWith('g1'));
    await waitFor(() => expect(notify.success).toHaveBeenCalledWith('Table freed'));
  });
});
