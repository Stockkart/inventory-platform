/** @vitest-environment jsdom */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { Input } from '@inventory-platform/ui-kit';
import { PaymentDialog } from './PaymentDialog';
import type { TableOrder } from '../types/tableOrders';

// The real field asks the shop API for the refund; here it only has to show what it was given.
vi.mock('@inventory-platform/product/cash', () => ({
  parseCashReceived: (raw: string) => {
    const t = raw.trim();
    if (t === '') return { kind: 'empty' };
    return Number(t) > 0 ? { kind: 'amount', amount: Number(t) } : { kind: 'invalid' };
  },
  CashReceivedField: ({
    cashDue,
    value,
    onChange,
  }: {
    cashDue: number;
    value: string;
    onChange: (v: string) => void;
  }) => (
    <Input
      aria-label={`Customer paid (cash due ${cashDue})`}
      value={value}
      onChange={(e) => onChange(e.target.value)}
    />
  ),
}));

const order = (over: Partial<TableOrder> = {}): TableOrder => ({
  id: 'o1',
  orderNo: 7,
  tableId: 't1',
  tableName: 'Table 1',
  groupId: 'g1',
  status: 'AWAITING_PAYMENT',
  customerName: 'Asha',
  customerPhone: '9876543210',
  existingCustomerId: null,
  existingCustomerName: null,
  lines: [],
  amount: 460,
  paid: 0,
  balance: 460,
  paidBreakdown: [],
  holdState: 'live',
  rejectReason: null,
  createdAt: '',
  paidClaimedAt: null,
  purchaseId: null,
  kotPending: false,
  soldOut: false,
  ...over,
});

function open(onSubmit = vi.fn(), o: TableOrder = order()) {
  render(<PaymentDialog order={o} pending={false} onClose={vi.fn()} onSubmit={onSubmit} />);
  return onSubmit;
}

afterEach(cleanup);

describe('PaymentDialog', () => {
  it('starts as cash for what the order still owes', () => {
    open();
    expect((screen.getByLabelText('Amount') as HTMLInputElement).value).toBe('460');
  });

  it('saves one cash leg, with no customer paid when the box is left empty', () => {
    const onSubmit = open();
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(onSubmit).toHaveBeenCalledWith({ legs: [{ mode: 'CASH', amount: 460 }] });
  });

  it('sends what the customer handed over with the cash leg', () => {
    const onSubmit = open();
    fireEvent.change(screen.getByLabelText('Customer paid (cash due 460)'), {
      target: { value: '500' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(onSubmit).toHaveBeenCalledWith({
      legs: [{ mode: 'CASH', amount: 460 }],
      cashReceived: 500,
    });
  });

  it('splits into cash and UPI legs, and the cash box follows the cash leg only', () => {
    const onSubmit = open();
    fireEvent.click(screen.getByLabelText('How'));
    fireEvent.click(screen.getByText('Cash + UPI'));
    fireEvent.change(screen.getByLabelText(/Cash amount/), { target: { value: '200' } });
    fireEvent.change(screen.getByLabelText(/UPI amount/), { target: { value: '260' } });
    expect(screen.getByLabelText('Customer paid (cash due 200)')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(onSubmit).toHaveBeenCalledWith({
      legs: [
        { mode: 'CASH', amount: 200 },
        { mode: 'UPI', amount: 260 },
      ],
    });
  });

  it('will not save while Customer paid is not an amount', () => {
    open();
    fireEvent.change(screen.getByLabelText('Customer paid (cash due 460)'), {
      target: { value: '4x0' },
    });
    expect((screen.getByRole('button', { name: 'Save' }) as HTMLButtonElement).disabled).toBe(true);
  });

  it('shows no customer paid box for an online-only payment', () => {
    open();
    fireEvent.click(screen.getByLabelText('How'));
    fireEvent.click(screen.getByText('UPI'));
    expect(screen.queryByLabelText(/Customer paid/)).toBeNull();
  });

  it('will not save until every leg has an amount', () => {
    open();
    fireEvent.click(screen.getByLabelText('How'));
    fireEvent.click(screen.getByText('Cash + UPI'));
    expect((screen.getByRole('button', { name: 'Save' }) as HTMLButtonElement).disabled).toBe(true);
  });
});
