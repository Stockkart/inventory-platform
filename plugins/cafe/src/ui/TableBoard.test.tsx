/** @vitest-environment jsdom */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, useLocation } from 'react-router';
import { TableBoard } from './TableBoard';
import type { BoardSession, BoardTable } from '../types/tables';

const api = vi.hoisted(() => ({ board: vi.fn(), create: vi.fn() }));
const notify = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));

vi.mock('../api/cafe-tables.api', () => ({ cafeTablesApi: api }));
vi.mock('../api/cafe-table-orders.api', () => ({ cafeTableOrdersApi: {} }));
vi.mock('@inventory-platform/session', () => ({ useNotify: notify }));
// The barrel reaches the shop API; the address it builds is tested in core/product.
vi.mock('@inventory-platform/product', () => ({
  CustomerBalanceTag: () => null,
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

function renderBoard() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <TableBoard
          orders={[]}
          ordersError={null}
          busy={false}
          printPending={() => false}
          onAction={vi.fn()}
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

  it('shows each table as a button that says free, the amount due, or paid', async () => {
    show(
      table('T1', session()),
      table('T2'),
      table('T3', session({ amountDue: 0, customerName: null })),
    );
    renderBoard();
    expect(await screen.findByRole('button', { name: /^T1, Rahul, .*₹924\.00$/ })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'T2, Free' }).textContent).toContain('Free');
    const paid = screen.getByRole('button', { name: /^T3/ });
    expect(paid.textContent).toMatch(/Guest, opened 7:42\sPM/);
    expect(paid.textContent).toContain('Paid');
  });

  it('shows a table with a waiting or stalled order as needing attention, never as paid', async () => {
    show(
      table('T1', session({ amountDue: 0, waitingCount: 1 })),
      table('T2', session({ amountDue: 0, stalledCount: 1 })),
    );
    renderBoard();
    const waiting = await screen.findByRole('button', { name: /^T1.*1 new order/ });
    const stalled = screen.getByRole('button', { name: /^T2.*1 not finished/ });
    expect(waiting.textContent).not.toContain('Paid');
    expect(stalled.textContent).not.toContain('Paid');
  });

  it('opens Sell for a free table', async () => {
    renderBoard();
    fireEvent.click(await screen.findByRole('button', { name: 'T2, Free' }));
    expect(where()).toBe('/sell/t2/new');
  });

  it('opens the checkout of a bill whose payment was started', async () => {
    show(table('T1', session({ billStatus: 'PENDING' })));
    renderBoard();
    fireEvent.click(await screen.findByRole('button', { name: /^T1/ }));
    expect(where()).toBe('/checkout/t1/p1');
  });

  it('opens a panel when the table needs a choice, and gives focus back on close', async () => {
    show(table('T1', session({ waitingCount: 1 })));
    renderBoard();
    const tile = await screen.findByRole('button', { name: /^T1/ });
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
    const tile = await screen.findByRole('button', { name: /^T1/ });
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
    expect(screen.getByRole('button', { name: /^T1/ })).toBeTruthy();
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
