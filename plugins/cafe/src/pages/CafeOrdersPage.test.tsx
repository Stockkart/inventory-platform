/** @vitest-environment jsdom */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { CafeOrdersPage } from './CafeOrdersPage';
import type { TableGroup, TableOrder } from '../types/tableOrders';

const api = vi.hoisted(() => ({ queue: vi.fn(), groups: vi.fn(), kot: vi.fn(), edit: vi.fn() }));
const printKot = vi.hoisted(() => vi.fn());
const notify = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));

vi.mock('../api/cafe-table-orders.api', () => ({ cafeTableOrdersApi: api }));
vi.mock('../lib/printKot', () => ({ printKot }));
vi.mock('@inventory-platform/session', () => ({ useNotify: notify }));
// The field reaches the shop API; these tests are about the page.
vi.mock('@inventory-platform/product', () => ({ CustomerBalanceTag: () => null }));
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
  ...over,
});

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <CafeOrdersPage />
    </QueryClientProvider>,
  );
}

describe('CafeOrdersPage', () => {
  beforeEach(() => {
    api.queue.mockResolvedValue([order]);
    api.groups.mockResolvedValue([]);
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

  it('keeps Print ticket again after the KOT went through but the print failed', async () => {
    api.kot.mockResolvedValue({ order, tickets: [{ kotId: 'k1' }], purchaseId: 'p1' });
    printKot.mockRejectedValueOnce(new Error('printer offline')).mockResolvedValueOnce(undefined);
    renderPage();
    fireEvent.click(await screen.findByRole('button', { name: 'Print KOT' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Print ticket again' }));
    await waitFor(() => expect(printKot).toHaveBeenCalledTimes(2));
    expect(printKot).toHaveBeenLastCalledWith('k1');
    expect(api.kot).toHaveBeenCalledTimes(1);
    await waitFor(() =>
      expect(screen.queryByRole('button', { name: 'Print ticket again' })).toBeNull(),
    );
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
});
