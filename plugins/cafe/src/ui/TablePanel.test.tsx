/** @vitest-environment jsdom */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { TablePanel } from './TablePanel';
import type { BoardSession } from '../types/tables';
import type { TableOrder } from '../types/tableOrders';

const navigate = vi.hoisted(() => vi.fn());
vi.mock('react-router', async (original) => ({
  ...(await original<typeof import('react-router')>()),
  useNavigate: () => navigate,
}));
vi.mock('@inventory-platform/product', () => ({
  CustomerBalanceTag: () => null,
  tableSellHref: (_t: unknown, bill?: string) => `sell:${bill ?? 'new'}`,
  tableCheckoutHref: (_t: unknown, bill: string) => `checkout:${bill}`,
  invoiceHistory: (invoiceNo: string) => ({ to: 'history', state: { invoiceNo } }),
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
const order = (over: Partial<TableOrder> = {}): TableOrder => ({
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
  amount: 50,
  paid: 0,
  balance: 50,
  paidBreakdown: [],
  holdState: 'none',
  rejectReason: null,
  createdAt: '',
  paidClaimedAt: null,
  purchaseId: null,
  kotPending: false,
  soldOut: false,
  ...over,
});

function renderPanel(sessions: BoardSession[], props: Record<string, unknown> = {}) {
  const on = { onAction: vi.fn(), onMerge: vi.fn(), onFree: vi.fn(), onClose: vi.fn() };
  render(
    <MemoryRouter>
      <TablePanel
        table={{ id: 't1', name: 'T1', active: true, sessions }}
        multiple={false}
        orders={[]}
        cooking={[]}
        ordersError={null}
        busy={false}
        printPending={() => false}
        {...on}
        {...props}
      />
    </MemoryRouter>,
  );
  return on;
}
const button = (name: string) => screen.queryByRole('button', { name });

describe('TablePanel', () => {
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it("lists each session's own waiting orders, with the usual actions", () => {
    const mine = order();
    const on = renderPanel(
      [session({ waitingCount: 1 }), session({ groupId: 'g2', customerName: null })],
      {
        orders: [
          mine,
          order({ id: 'o2', orderNo: 8, groupId: 'other' }),
          order({ id: 'o3', orderNo: 9, status: 'REJECTED', paid: 50 }),
        ],
      },
    );
    const rahul = screen.getByRole('group', { name: 'Rahul' });
    expect(within(rahul).getByText('1 new order')).toBeTruthy();
    expect(screen.getAllByRole('article')).toHaveLength(1);
    fireEvent.click(within(rahul).getByRole('button', { name: 'Print KOT' }));
    expect(on.onAction).toHaveBeenCalledWith('kot', mine);
    expect(screen.getByRole('group', { name: /Guest, opened 7:42\sPM/ })).toBeTruthy();
  });

  it('says so when the orders did not load', () => {
    renderPanel([session({ waitingCount: 1 })], { ordersError: new Error('No internet') });
    expect(screen.getByText('No internet')).toBeTruthy();
  });

  it("opens a new bill for one customer's session that has none", () => {
    const unbilled = session({ purchaseId: null, billStatus: null, paidOnly: true });
    renderPanel([unbilled]);
    fireEvent.click(screen.getByRole('button', { name: 'Add items' }));
    expect(navigate).toHaveBeenLastCalledWith('sell:new');
    cleanup();
    // Several customers: that would be another session, which New bill already offers.
    renderPanel([unbilled], { multiple: true });
    expect(button('Add items')).toBeNull();
    cleanup();
    renderPanel([unbilled], {
      table: { id: 't1', name: 'T1', active: false, sessions: [unbilled] },
    });
    expect(button('Add items')).toBeNull();
  });

  it('shows a paid order in History instead of opening an empty Sell', () => {
    const paid = session({ purchaseId: null, billStatus: null, amountDue: 0, paidOnly: true });
    const billed = order({ status: 'SENT', purchaseId: 'own-1', billed: true, invoiceNo: 'INV-7' });
    renderPanel([paid], {
      cooking: [billed, order({ id: 'x', groupId: 'other', billed: true, invoiceNo: 'INV-9' })],
    });
    fireEvent.click(screen.getByRole('button', { name: 'View bill' }));
    expect(navigate).toHaveBeenLastCalledWith('history', { state: { invoiceNo: 'INV-7' } });
    expect(button('Open bill')).toBeNull();
    cleanup();
    renderPanel([paid], {
      cooking: [
        billed,
        // Two orders on one paid table bill: one button.
        { ...billed, id: 'o2', orderNo: 8, purchaseId: 'b1', invoiceNo: 'INV-8' },
        { ...billed, id: 'o3', orderNo: 9, purchaseId: 'b1', invoiceNo: 'INV-8' },
      ],
    });
    fireEvent.click(screen.getByRole('button', { name: 'View bill #8' }));
    expect(navigate).toHaveBeenLastCalledWith('history', { state: { invoiceNo: 'INV-8' } });
    expect(button('View bill #9')).toBeNull();
  });

  it('opens the bill, or its checkout once payment was started', () => {
    renderPanel([session({ waitingCount: 1 })]);
    fireEvent.click(screen.getByRole('button', { name: 'Open bill' }));
    expect(navigate).toHaveBeenLastCalledWith('sell:p1');
    cleanup();
    renderPanel([session({ waitingCount: 1, billStatus: 'PENDING' })]);
    fireEvent.click(screen.getByRole('button', { name: 'Open bill' }));
    expect(navigate).toHaveBeenLastCalledWith('checkout:p1');
  });

  it('frees a paid-only table after a confirm', () => {
    renderPanel([session({ waitingCount: 1 })]);
    expect(button('Free table')).toBeNull();
    cleanup();
    const on = renderPanel([session({ purchaseId: null, billStatus: null, paidOnly: true })]);
    fireEvent.click(screen.getByRole('button', { name: 'Free table' }));
    expect(on.onFree).not.toHaveBeenCalled();
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Free table' }));
    expect(on.onFree).toHaveBeenCalledWith('g1');
  });

  it('offers Merge into... only with two or more sessions', () => {
    renderPanel([session({ waitingCount: 1 })]);
    expect(button('Merge into...')).toBeNull();
    cleanup();
    const second = session({ groupId: 'g2', purchaseId: 'p2', customerName: 'Priya' });
    const on = renderPanel([session(), second]);
    fireEvent.click(
      within(screen.getByRole('group', { name: 'Priya' })).getByRole('button', {
        name: 'Merge into...',
      }),
    );
    expect(on.onMerge).toHaveBeenCalledWith(second, expect.objectContaining({ id: 't1' }));
  });

  it('offers New bill only when the shop allows several customers', () => {
    renderPanel([session({ waitingCount: 1 })]);
    expect(button('New bill')).toBeNull();
    cleanup();
    renderPanel([session({ waitingCount: 1 })], { multiple: true });
    fireEvent.click(screen.getByRole('button', { name: 'New bill' }));
    expect(navigate).toHaveBeenLastCalledWith('sell:new');
  });

  it('says the table is free once its last session ends', () => {
    renderPanel([]);
    expect(screen.getByText('This table is free.')).toBeTruthy();
  });
});
