/** @vitest-environment jsdom */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { TableOrderCard } from './TableOrderCard';
import type { TableOrder } from '../types/tableOrders';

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
  lines: [{ sellableRef: 'menu:a', name: 'Cake', quantity: 2, unitPrice: 50, note: null }],
  amount: 100,
  paid: 100,
  balance: 0,
  holdState: 'live',
  rejectReason: null,
  createdAt: '',
  paidClaimedAt: null,
  purchaseId: null,
  ...over,
});

describe('TableOrderCard', () => {
  afterEach(cleanup);

  it('shows the server amounts and the print action on a ready order', () => {
    const onAction = vi.fn();
    render(<TableOrderCard order={order()} busy={false} onAction={onAction} />);
    expect(screen.getByText('Total ₹100.00')).toBeTruthy();
    expect(screen.getByText('Settled')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Print KOT' }));
    expect(onAction).toHaveBeenCalledWith('kot', expect.objectContaining({ id: 'o1' }));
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
});
