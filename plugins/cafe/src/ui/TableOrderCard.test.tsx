/** @vitest-environment jsdom */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { TableOrderCard } from './TableOrderCard';
import type { TableOrder } from '../types/tableOrders';

vi.mock('@inventory-platform/product', () => ({
  CustomerBalanceTag: (p: { customerId: string; customerName: string; showPurchases: boolean }) =>
    `balance of ${p.customerId} ${p.customerName} ${p.showPurchases}`,
}));

const order = (over: Partial<TableOrder> = {}): TableOrder => ({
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
    { sellableRef: 'menu:a', name: 'Cake', quantity: 2, unitPrice: 50, lineTotal: 99, note: null },
  ],
  amount: 100,
  paid: 100,
  balance: 0,
  paidBreakdown: [{ mode: 'CASH', amount: 100 }],
  holdState: 'live',
  rejectReason: null,
  createdAt: '',
  paidClaimedAt: null,
  purchaseId: null,
  kotPending: false,
  soldOut: false,
  ...over,
});

describe('TableOrderCard', () => {
  afterEach(cleanup);

  it('shows the server amounts and the print action on a ready order', () => {
    const onAction = vi.fn();
    render(<TableOrderCard order={order()} busy={false} onAction={onAction} />);
    expect(screen.getByText('Total ₹100.00')).toBeTruthy();
    expect(screen.getByText('Settled')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Print KOT + bill' }));
    expect(onAction).toHaveBeenCalledWith('kot', expect.objectContaining({ id: 'o1' }));
  });

  it('shows a counter order by its token, with its money left to the bill', () => {
    const counter = order({
      status: 'SENT',
      counter: true,
      tokenNo: '12',
      customerName: null,
      customerPhone: null,
      paid: 0,
      balance: 100,
    });
    const { rerender } = render(<TableOrderCard order={counter} busy={false} onAction={vi.fn()} />);
    expect(screen.getByRole('heading', { name: 'Token 12 · Guest' })).toBeTruthy();
    expect(screen.getByText("On the table's bill")).toBeTruthy();
    expect(screen.queryByText(/Collect/)).toBeNull();
    expect(screen.getByRole('button', { name: 'Delivered' })).toBeTruthy();
    rerender(
      <TableOrderCard
        order={{ ...counter, billed: true, tableBillPaid: true }}
        busy={false}
        onAction={vi.fn()}
      />,
    );
    expect(screen.getByText('Paid')).toBeTruthy();
  });

  it('offers the KOT alone while the order is not fully paid', () => {
    render(
      <TableOrderCard order={order({ paid: 0, balance: 100 })} busy={false} onAction={vi.fn()} />,
    );
    expect(screen.getByRole('button', { name: 'Print KOT' })).toBeTruthy();
  });

  it('offers no refund while a failed bill can still be retried', () => {
    render(
      <TableOrderCard
        order={order({ status: 'SENT', kotPending: true })}
        busy={false}
        onAction={vi.fn()}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'More actions' }));
    expect(screen.queryByText('Hand back money')).toBeNull();
    expect(screen.getByText('Reject')).toBeTruthy();
  });

  it('offers no way to hand back money once billed', () => {
    render(
      <TableOrderCard
        order={order({ status: 'SENT', billed: true, balance: -5 })}
        busy={false}
        onAction={vi.fn()}
      />,
    );
    expect(screen.queryByRole('button', { name: 'Hand back money' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'More actions' })).toBeNull();
    expect(screen.getByText('Cooking')).toBeTruthy();
  });

  it('asks for no money on an order the table bill already covers', () => {
    render(
      <TableOrderCard
        order={order({ status: 'SENT', billed: true, paid: 0, balance: 100 })}
        busy={false}
        onAction={vi.fn()}
      />,
    );
    expect(screen.getByText('Billed')).toBeTruthy();
    expect(screen.queryByText(/Collect/)).toBeNull();
  });

  it('shows the voucher the customer applied', () => {
    render(
      <TableOrderCard
        order={order({ voucherCode: 'SAVE10', voucherDiscount: 10 })}
        busy={false}
        onAction={vi.fn()}
      />,
    );
    expect(screen.getByText(/Voucher SAVE10: .*10.* off/)).toBeTruthy();
  });

  it('marks a take-away order, even after its KOT went out', () => {
    render(
      <TableOrderCard
        order={order({ orderType: 'TAKE_AWAY', status: 'SENT' })}
        busy={false}
        onAction={vi.fn()}
      />,
    );
    expect(screen.getByText('Take away')).toBeTruthy();
  });

  it.each(['DINE_IN', undefined] as const)('says nothing about the type when it is %s', (type) => {
    render(<TableOrderCard order={order({ orderType: type })} busy={false} onAction={vi.fn()} />);
    expect(screen.queryByText('Take away')).toBeNull();
    expect(screen.queryByText('Dine in')).toBeNull();
  });

  it('shows the line total from the server, not unitPrice times quantity', () => {
    render(<TableOrderCard order={order()} busy={false} onAction={vi.fn()} />);
    expect(screen.getByText('₹99.00')).toBeTruthy();
    expect(screen.queryByText('₹100.00')).toBeNull();
  });

  it('tells the cashier to refund a paid order whose item sold out', () => {
    render(
      <TableOrderCard
        order={order({ status: 'CUSTOMER_SAYS_PAID', soldOut: true, paid: 120 })}
        busy={false}
        onAction={vi.fn()}
      />,
    );
    expect(screen.getByText(/Sold out after payment/)).toBeTruthy();
  });

  it('offers Retry KOT and Reject on a sent order whose bill write did not finish', () => {
    const onAction = vi.fn();
    render(
      <TableOrderCard
        order={order({ status: 'SENT', kotPending: true })}
        busy={false}
        onAction={onAction}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Retry KOT + bill' }));
    expect(onAction).toHaveBeenCalledWith('kot', expect.objectContaining({ id: 'o1' }));
    fireEvent.click(screen.getByRole('button', { name: 'More actions' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Reject' }));
    expect(onAction).toHaveBeenCalledWith('reject', expect.objectContaining({ id: 'o1' }));
  });

  it('offers Print ticket again when the ticket did not reach paper', () => {
    const onAction = vi.fn();
    render(
      <TableOrderCard
        order={order({ status: 'SENT' })}
        busy={false}
        printPending
        onAction={onAction}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Print ticket again' }));
    expect(onAction).toHaveBeenCalledWith('print', expect.objectContaining({ id: 'o1' }));
    expect(screen.queryByRole('button', { name: 'Retry KOT' })).toBeNull();
  });

  it('blocks Print KOT while payment is outstanding and says what to collect', () => {
    render(
      <TableOrderCard
        order={order({ status: 'AWAITING_PAYMENT', paid: 0, balance: 100 })}
        busy={false}
        onAction={vi.fn()}
      />,
    );
    expect((screen.getByRole('button', { name: 'Print KOT' }) as HTMLButtonElement).disabled).toBe(
      true,
    );
    expect(screen.getByText('Collect ₹100.00')).toBeTruthy();
  });

  it('says return when the edit left the guest over-paid', () => {
    render(
      <TableOrderCard order={order({ paid: 100, balance: -30 })} busy={false} onAction={vi.fn()} />,
    );
    expect(screen.getByText('Return ₹30.00')).toBeTruthy();
  });

  it('badges a guest who is already a shop customer', () => {
    render(
      <TableOrderCard
        order={order({ existingCustomerId: 'c1', existingCustomerName: 'Asha K' })}
        busy={false}
        onAction={vi.fn()}
      />,
    );
    expect(screen.getByText('Existing customer: Asha K')).toBeTruthy();
  });

  it('shows the balance tag for an existing customer, and none for a new guest', () => {
    const { rerender } = render(
      <TableOrderCard
        order={order({ existingCustomerId: 'c1', existingCustomerName: 'Asha K' })}
        busy={false}
        onAction={vi.fn()}
      />,
    );
    expect(screen.getByText(/balance of c1 Asha K true/)).toBeTruthy();
    rerender(<TableOrderCard order={order()} busy={false} onAction={vi.fn()} />);
    expect(screen.queryByText(/balance of/)).toBeNull();
  });

  it('tags held stock, and says nothing when the order has no counted stock', () => {
    const { rerender } = render(<TableOrderCard order={order()} busy={false} onAction={vi.fn()} />);
    expect(screen.getByText('Stock held')).toBeTruthy();
    rerender(
      <TableOrderCard order={order({ holdState: 'expired' })} busy={false} onAction={vi.fn()} />,
    );
    expect(screen.getByText('Stock hold ended')).toBeTruthy();
    rerender(
      <TableOrderCard order={order({ holdState: 'none' })} busy={false} onAction={vi.fn()} />,
    );
    expect(screen.queryByText(/stock/i)).toBeNull();
  });

  it('says how the order was paid', () => {
    render(
      <TableOrderCard
        order={order({
          paidBreakdown: [
            { mode: 'CASH', amount: 40 },
            { mode: 'UPI', amount: 60 },
          ],
        })}
        busy={false}
        onAction={vi.fn()}
      />,
    );
    expect(screen.getByText('Paid by Cash ₹40.00 · UPI ₹60.00')).toBeTruthy();
  });

  it('keeps Hand back money in More on a settled order, so a wrong mode can be undone', () => {
    const onAction = vi.fn();
    render(<TableOrderCard order={order()} busy={false} onAction={onAction} />);
    expect(screen.queryByRole('button', { name: 'Hand back money' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /more/i }));
    fireEvent.click(screen.getByText('Hand back money'));
    expect(onAction).toHaveBeenCalledWith('refund', expect.objectContaining({ id: 'o1' }));
  });

  it('shows no Hand back money at all while nothing is paid', () => {
    render(
      <TableOrderCard
        order={order({ paid: 0, balance: 100, paidBreakdown: [] })}
        busy={false}
        onAction={vi.fn()}
      />,
    );
    expect(screen.queryByText('Hand back money')).toBeNull();
    expect(screen.queryByText(/Paid by/)).toBeNull();
  });

  it('offers only a refund on a rejected order that still holds money', () => {
    render(
      <TableOrderCard
        order={order({ status: 'REJECTED', paid: 100, balance: -100 })}
        busy={false}
        onAction={vi.fn()}
      />,
    );
    expect(screen.getByRole('button', { name: 'Hand back money' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Print KOT' })).toBeNull();
  });

  it('queueLineShowsExtrasUnderTheName', () => {
    render(
      <TableOrderCard
        order={order({
          lines: [
            {
              sellableRef: 'menu:p@~crust=thin~top=paneer',
              name: 'Margherita',
              quantity: 1,
              unitPrice: 290,
              lineTotal: 290,
              note: null,
              extras: [
                { name: 'Thin crust', price: 0 },
                { name: 'Paneer', price: 40 },
              ],
            },
          ],
        })}
        busy={false}
        onAction={vi.fn()}
      />,
    );
    expect(screen.getByText('Margherita')).toBeTruthy();
    expect(screen.getByText('Thin crust, Paneer')).toBeTruthy();
    // One amount for the whole line; the extras carry none of their own.
    expect(screen.queryByText('₹40.00')).toBeNull();
  });
});
