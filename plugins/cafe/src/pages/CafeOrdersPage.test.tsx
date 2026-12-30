/** @vitest-environment jsdom */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router';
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
}));
const tablesApi = vi.hoisted(() => ({ board: vi.fn() }));
const print = vi.hoisted(() => ({ printOrder: vi.fn(), reprintBill: vi.fn() }));
const NotPrintedError = vi.hoisted(() => class extends Error {});
const notify = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));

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
    tables: [{ id: 't1', name: 'Table 1', active: true, sessions }],
  });

function renderPage(tab: RegExp | null = /^New/) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <CafeOrdersPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
  if (tab) fireEvent.click(screen.getByRole('tab', { name: tab }));
}

describe('CafeOrdersPage', () => {
  beforeEach(() => {
    api.queue.mockResolvedValue([order]);
    api.kitchen.mockResolvedValue({ cooking: [], delivered: [] });
    api.groups.mockResolvedValue([]);
    showTable();
    print.reprintBill.mockResolvedValue(undefined);
  });
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it('reads the open sessions only once Move is chosen, and offers the others at the table', async () => {
    api.groups.mockResolvedValue([group(), group({ id: 'g2', customerName: 'Ravi' })]);
    renderPage();
    fireEvent.click(await screen.findByRole('button', { name: 'More actions' }));
    expect(api.groups).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('menuitem', { name: 'Move to another session' }));
    fireEvent.click(await screen.findByLabelText('Into session'));
    expect(await screen.findByRole('option', { name: /Ravi · 9876543210/ })).toBeTruthy();
    expect(screen.queryByRole('option', { name: /Asha/ })).toBeNull();
  });

  it('says the open sessions did not load, not that there are none', async () => {
    api.groups.mockRejectedValue(new Error('No internet'));
    renderPage();
    fireEvent.click(await screen.findByRole('button', { name: 'More actions' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Move to another session' }));
    expect(await screen.findByText('No internet')).toBeTruthy();
    expect(screen.queryByText(/No other open session/)).toBeNull();
  });

  it('prints the KOT and the bill in one press for a paid order', async () => {
    api.kot.mockResolvedValue({ order, tickets: [], purchaseId: 'p1' });
    renderPage();
    fireEvent.click(await screen.findByRole('button', { name: 'Print KOT + bill' }));
    await waitFor(() => expect(print.printOrder).toHaveBeenCalledWith('o1', 7, { bill: true }));
    expect(notify.success).toHaveBeenCalledWith('Order #7 sent to the kitchen');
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
    fireEvent.click(await screen.findByRole('button', { name: 'Print KOT + bill' }));
    await waitFor(() =>
      expect(notify.error).toHaveBeenCalledWith('Order #7: bill not made. No stock'),
    );
    expect(print.printOrder).toHaveBeenCalledWith('o1', 7, { bill: true });
  });

  it('keeps Print ticket again after the KOT went through but the print failed', async () => {
    api.kot.mockResolvedValue({ order, tickets: [], purchaseId: 'p1' });
    print.printOrder.mockRejectedValueOnce(new Error('printer offline'));
    renderPage();
    fireEvent.click(await screen.findByRole('button', { name: 'Print KOT + bill' }));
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
    fireEvent.click(await screen.findByRole('button', { name: 'Print KOT' }));
    await waitFor(() =>
      expect(notify.success).toHaveBeenCalledWith('Order #7 sent to the kitchen'),
    );
    expect(print.printOrder).not.toHaveBeenCalled();
  });

  it('does not stamp REPRINT on a ticket the printer never got', async () => {
    api.kot.mockResolvedValue({ order, tickets: [ticket], purchaseId: 'p1' });
    print.printOrder.mockRejectedValueOnce(new NotPrintedError('printer offline'));
    renderPage();
    fireEvent.click(await screen.findByRole('button', { name: 'Print KOT + bill' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Print ticket again' }));
    await waitFor(() => expect(print.printOrder).toHaveBeenCalledTimes(2));
    expect(print.printOrder).toHaveBeenLastCalledWith('o1', 7, { bill: true, reprint: false });
  });

  it('stamps REPRINT when retrying an order whose ticket already went out', async () => {
    const failed = { ...order, status: 'SENT' as const, purchaseId: 'p1', kotPending: true };
    api.queue.mockResolvedValue([failed]);
    api.kot.mockResolvedValue({ order: failed, tickets: [ticket], purchaseId: 'p1' });
    renderPage();
    fireEvent.click(await screen.findByRole('button', { name: 'Retry KOT + bill' }));
    await waitFor(() =>
      expect(print.printOrder).toHaveBeenCalledWith('o1', 7, { bill: true, reprint: true }),
    );
  });

  it('always stamps Reprint KOT, whichever screen printed the first one', async () => {
    api.queue.mockResolvedValue([]);
    api.kitchen.mockResolvedValue({ cooking: [{ ...order, status: 'SENT' }], delivered: [] });
    renderPage();
    fireEvent.click(await screen.findByRole('tab', { name: 'Cooking (1)' }));
    fireEvent.click(screen.getByRole('button', { name: 'Reprint KOT' }));
    await waitFor(() =>
      expect(print.printOrder).toHaveBeenCalledWith('o1', 7, { bill: false, reprint: true }),
    );
  });

  it('marks a cooking order delivered and reprints its bill', async () => {
    const cooking = { ...order, status: 'SENT' as const, purchaseId: 'p1', billed: true };
    api.queue.mockResolvedValue([]);
    api.kitchen.mockResolvedValue({ cooking: [cooking], delivered: [] });
    api.delivered.mockResolvedValue(cooking);
    renderPage();
    fireEvent.click(await screen.findByRole('tab', { name: 'Cooking (1)' }));
    fireEvent.click(screen.getByRole('button', { name: 'Reprint bill' }));
    await waitFor(() => expect(print.reprintBill).toHaveBeenCalledWith('p1'));
    fireEvent.click(screen.getByRole('button', { name: 'Delivered' }));
    await waitFor(() => expect(api.delivered).toHaveBeenCalledWith('o1'));
  });

  it('can undo delivered', async () => {
    const done = { ...order, status: 'SENT' as const, deliveredAt: '2026-12-29T10:00:00Z' };
    api.queue.mockResolvedValue([]);
    api.kitchen.mockResolvedValue({ cooking: [], delivered: [done] });
    api.undoDelivered.mockResolvedValue(done);
    renderPage();
    fireEvent.click(await screen.findByRole('tab', { name: 'Delivered (1)' }));
    fireEvent.click(screen.getByRole('button', { name: 'Undo delivered' }));
    await waitFor(() => expect(api.undoDelivered).toHaveBeenCalledWith('o1'));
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

  it('is titled Dine In and opens on the tables', async () => {
    renderPage(null);
    expect(meta()[0]).toEqual({ title: 'Dine In - StockKart' });
    expect(screen.getByRole('heading', { name: 'Dine In' })).toBeTruthy();
    const tabs = screen.getAllByRole('tab').map((tab) => tab.textContent);
    expect(tabs[0]).toBe('Tables');
    expect(screen.getByRole('tab', { name: 'Tables' }).getAttribute('aria-selected')).toBe('true');
    expect(await screen.findByRole('button', { name: 'Table 1, Free' })).toBeTruthy();
  });

  it('works a waiting order from the panel of its table', async () => {
    showTable(session({ waitingCount: 1 }));
    api.kot.mockResolvedValue({ order, tickets: [], purchaseId: 'p1' });
    renderPage(null);
    fireEvent.click(await screen.findByRole('button', { name: /^Table 1/ }));
    fireEvent.click(await screen.findByRole('button', { name: 'Print KOT + bill' }));
    await waitFor(() => expect(api.kot).toHaveBeenCalledWith('o1'));
  });

  it('never shows a blank or null session in the Move and Merge pickers', async () => {
    api.groups.mockResolvedValue([
      group(),
      group({ id: 'g2', customerName: null, customerPhone: null }),
    ]);
    renderPage();
    for (const action of ['Move to another session', 'Merge session']) {
      fireEvent.click(await screen.findByRole('button', { name: 'More actions' }));
      fireEvent.click(screen.getByRole('menuitem', { name: action }));
      fireEvent.click(await screen.findByLabelText('Into session'));
      const options = await screen.findAllByRole('option');
      expect(options).toHaveLength(1);
      expect(options[0].textContent).toMatch(/^Guest, opened 7:42\sPM$/);
      fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    }
  });

  it("merges two bills from the panel, and shows the API's refusal", async () => {
    showTable(session(), session({ groupId: 'g2', purchaseId: 'p2', customerName: 'Ravi' }));
    api.groups.mockResolvedValue([group(), group({ id: 'g2', customerName: 'Ravi' })]);
    api.mergeGroup.mockRejectedValue(new Error('This session is already closed'));
    renderPage(null);
    fireEvent.click(await screen.findByRole('button', { name: /^Table 1/ }));
    fireEvent.click(screen.getAllByRole('button', { name: 'Merge into...' })[0]);
    fireEvent.click(await screen.findByLabelText('Into session'));
    fireEvent.click(await screen.findByRole('option', { name: /Ravi/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Merge' }));
    await waitFor(() => expect(api.mergeGroup).toHaveBeenCalledWith('g1', 'g2'));
    await waitFor(() =>
      expect(notify.error).toHaveBeenCalledWith('This session is already closed'),
    );
  });

  it('closes the session to free a table', async () => {
    showTable(session({ purchaseId: null, billStatus: null, amountDue: 0, paidOnly: true }));
    api.closeGroup.mockResolvedValue(undefined);
    renderPage(null);
    fireEvent.click(await screen.findByRole('button', { name: /^Table 1/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Free table' }));
    fireEvent.click(screen.getAllByRole('button', { name: 'Free table' })[1]);
    await waitFor(() => expect(api.closeGroup).toHaveBeenCalledWith('g1'));
    await waitFor(() => expect(notify.success).toHaveBeenCalledWith('Table freed'));
  });
});
