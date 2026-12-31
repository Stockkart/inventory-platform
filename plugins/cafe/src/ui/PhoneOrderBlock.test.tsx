/** @vitest-environment jsdom */
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ComponentProps } from 'react';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { PhoneOrderBlock } from './PhoneOrderBlock';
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

const confirm = vi.fn(async () => true);
/** The block with the panel's Check payment wired to a spy. */
function Block(
  props: Omit<ComponentProps<typeof PhoneOrderBlock>, 'onConfirmPayment'> &
    Partial<Pick<ComponentProps<typeof PhoneOrderBlock>, 'onConfirmPayment'>>,
) {
  return <PhoneOrderBlock onConfirmPayment={confirm} {...props} />;
}
const more = () => fireEvent.click(screen.getByRole('button', { name: 'More for order 7' }));

describe('PhoneOrderBlock', () => {
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it('shows the server amounts and the print action on a ready order', () => {
    const onAction = vi.fn();
    render(<Block order={order()} busy={false} onAction={onAction} />);
    expect(screen.getByText('Phone order #7')).toBeTruthy();
    expect(screen.getByText('Paid ✓ ₹100 · Cash')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Accept & send to kitchen' }));
    expect(onAction).toHaveBeenCalledWith('kot', expect.objectContaining({ id: 'o1' }));
  });

  it('offers the KOT alone while the order is not fully paid', () => {
    render(<Block order={order({ paid: 0, balance: 100 })} busy={false} onAction={vi.fn()} />);
    expect(screen.getByRole('button', { name: 'Accept & send to kitchen' })).toBeTruthy();
  });

  it('offers no refund while a failed bill can still be retried', () => {
    render(
      <Block order={order({ status: 'SENT', kotPending: true })} busy={false} onAction={vi.fn()} />,
    );
    more();
    expect(screen.queryByText('Hand back money')).toBeNull();
    expect(screen.getByText('Reject')).toBeTruthy();
  });

  it('offers no way to hand back money once billed', () => {
    render(
      <Block
        order={order({ status: 'SENT', billed: true, balance: -5 })}
        busy={false}
        onAction={vi.fn()}
      />,
    );
    expect(screen.queryByRole('button', { name: 'Hand back money' })).toBeNull();
    more();
    expect(screen.queryByText('Hand back money')).toBeNull();
    expect(screen.getByText('In kitchen')).toBeTruthy();
  });

  it('asks for no money on an order the table bill already covers', () => {
    render(
      <Block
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
      <Block
        order={order({ voucherCode: 'SAVE10', voucherDiscount: 10 })}
        busy={false}
        onAction={vi.fn()}
      />,
    );
    expect(screen.getByText(/Voucher SAVE10: .*10.* off/)).toBeTruthy();
  });

  it('marks a take-away order, even after its KOT went out', () => {
    render(
      <Block
        order={order({ orderType: 'TAKE_AWAY', status: 'SENT' })}
        busy={false}
        onAction={vi.fn()}
      />,
    );
    expect(screen.getByText('Take away')).toBeTruthy();
  });

  it.each(['DINE_IN', undefined] as const)('says nothing about the type when it is %s', (type) => {
    render(<Block order={order({ orderType: type })} busy={false} onAction={vi.fn()} />);
    expect(screen.queryByText('Take away')).toBeNull();
    expect(screen.queryByText('Dine in')).toBeNull();
  });

  it('shows the line total from the server, not unitPrice times quantity', () => {
    render(<Block order={order()} busy={false} onAction={vi.fn()} />);
    expect(screen.getByText('₹99.00')).toBeTruthy();
    expect(screen.queryByText('₹100.00')).toBeNull();
  });

  it('tells the cashier to refund a paid order whose item sold out', () => {
    render(
      <Block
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
      <Block
        order={order({ status: 'SENT', kotPending: true })}
        busy={false}
        onAction={onAction}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Send to kitchen again' }));
    expect(onAction).toHaveBeenCalledWith('kot', expect.objectContaining({ id: 'o1' }));
    more();
    fireEvent.click(screen.getByRole('menuitem', { name: 'Reject' }));
    expect(onAction).toHaveBeenCalledWith('reject', expect.objectContaining({ id: 'o1' }));
  });

  it('offers Print ticket again when the ticket did not reach paper', () => {
    const onAction = vi.fn();
    render(
      <Block order={order({ status: 'SENT' })} busy={false} printPending onAction={onAction} />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Print ticket again' }));
    expect(onAction).toHaveBeenCalledWith('print', expect.objectContaining({ id: 'o1' }));
    expect(screen.queryByRole('button', { name: 'Send to kitchen again' })).toBeNull();
  });

  it('a pay-first order: Add payment is the step, no send until paid, and it says what to collect', () => {
    const onAction = vi.fn();
    render(
      <Block
        order={order({ status: 'AWAITING_PAYMENT', paid: 0, balance: 100, paidBreakdown: [] })}
        busy={false}
        onAction={onAction}
      />,
    );
    expect(screen.queryByRole('button', { name: 'Accept & send to kitchen' })).toBeNull();
    expect(screen.getByText('Collect ₹100.00 · total ₹100.00')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Add payment' }));
    expect(onAction).toHaveBeenCalledWith('pay', expect.objectContaining({ id: 'o1' }));
  });

  it('says return when the edit left the guest over-paid', () => {
    render(<Block order={order({ paid: 100, balance: -30 })} busy={false} onAction={vi.fn()} />);
    expect(screen.getByText('Return ₹30.00 · total ₹100.00')).toBeTruthy();
  });

  it('badges a guest who is already a shop customer', () => {
    render(
      <Block
        order={order({ existingCustomerId: 'c1', existingCustomerName: 'Asha K' })}
        busy={false}
        onAction={vi.fn()}
      />,
    );
    expect(screen.getByText('Existing customer: Asha K')).toBeTruthy();
  });

  it('shows the balance tag for an existing customer, and none for a new guest', () => {
    const { rerender } = render(
      <Block
        order={order({ existingCustomerId: 'c1', existingCustomerName: 'Asha K' })}
        busy={false}
        onAction={vi.fn()}
      />,
    );
    expect(screen.getByText(/balance of c1 Asha K true/)).toBeTruthy();
    rerender(<Block order={order()} busy={false} onAction={vi.fn()} />);
    expect(screen.queryByText(/balance of/)).toBeNull();
  });

  it('tags held stock, and says nothing when the order has no counted stock', () => {
    const { rerender } = render(<Block order={order()} busy={false} onAction={vi.fn()} />);
    expect(screen.getByText('Stock held')).toBeTruthy();
    rerender(<Block order={order({ holdState: 'expired' })} busy={false} onAction={vi.fn()} />);
    expect(screen.getByText('Stock hold ended')).toBeTruthy();
    rerender(<Block order={order({ holdState: 'none' })} busy={false} onAction={vi.fn()} />);
    expect(screen.queryByText(/stock/i)).toBeNull();
  });

  it('says how the order was paid', () => {
    render(
      <Block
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
    expect(screen.getByText('Paid ✓ Cash ₹40 · UPI ₹60')).toBeTruthy();
  });

  it('keeps Hand back money in More on a settled order, so a wrong mode can be undone', () => {
    const onAction = vi.fn();
    render(<Block order={order()} busy={false} onAction={onAction} />);
    expect(screen.queryByRole('button', { name: 'Hand back money' })).toBeNull();
    more();
    fireEvent.click(screen.getByText('Hand back money'));
    expect(onAction).toHaveBeenCalledWith('refund', expect.objectContaining({ id: 'o1' }));
  });

  it('shows no Hand back money at all while nothing is paid', () => {
    render(
      <Block
        order={order({ paid: 0, balance: 100, paidBreakdown: [] })}
        busy={false}
        onAction={vi.fn()}
      />,
    );
    expect(screen.queryByText('Hand back money')).toBeNull();
    expect(screen.queryByText(/Paid ✓/)).toBeNull();
  });

  it('offers only a refund on a rejected order that still holds money', () => {
    render(
      <Block
        order={order({ status: 'REJECTED', paid: 100, balance: -100 })}
        busy={false}
        onAction={vi.fn()}
      />,
    );
    expect(screen.getByRole('button', { name: 'Hand back money' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Accept & send to kitchen' })).toBeNull();
  });

  it('queueLineShowsExtrasUnderTheName', () => {
    render(
      <Block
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
  it('speaks the cards’ words and says how, when and that the bill prints (G4, G5)', () => {
    render(
      <Block
        order={order({
          paid: 350,
          lastPaidAt: '2026-12-31T05:00:00Z',
          paidBreakdown: [{ mode: 'UPI', amount: 350 }],
        })}
        busy={false}
        onAction={vi.fn()}
      />,
    );
    expect(screen.getByText('Waiting for you')).toBeTruthy();
    expect(screen.getByText('Paid ✓ ₹350 · UPI · 10:30 am')).toBeTruthy();
    expect(screen.getByText('Paid in full: sending also prints the bill.')).toBeTruthy();
    expect(screen.queryByText(/Ready for kitchen|Print KOT/)).toBeNull();
  });

  it('says when the guest said they paid', () => {
    render(
      <Block
        order={order({
          status: 'CUSTOMER_SAYS_PAID',
          paid: 0,
          balance: 100,
          paidBreakdown: [],
          paidClaimedAt: '2026-12-31T05:00:00Z',
        })}
        busy={false}
        onAction={vi.fn()}
      />,
    );
    expect(screen.getByText('Guest says paid at 10:30 am, check it')).toBeTruthy();
  });

  it('Edit and Reject are the same actions as before (H2)', () => {
    const onAction = vi.fn();
    render(<Block order={order()} busy={false} onAction={onAction} />);
    fireEvent.click(screen.getByRole('button', { name: 'Edit' }));
    expect(onAction).toHaveBeenLastCalledWith('edit', expect.objectContaining({ id: 'o1' }));
    more();
    fireEvent.click(screen.getByRole('menuitem', { name: 'Reject' }));
    expect(onAction).toHaveBeenLastCalledWith('reject', expect.objectContaining({ id: 'o1' }));
  });

  it('moves to another guest only when the table has one', () => {
    const onAction = vi.fn();
    const { rerender } = render(<Block order={order()} busy={false} onAction={onAction} />);
    more();
    expect(screen.queryByRole('menuitem', { name: 'Move to another guest' })).toBeNull();
    rerender(<Block order={order()} busy={false} canMove onAction={onAction} />);
    fireEvent.click(screen.getByRole('menuitem', { name: 'Move to another guest' }));
    expect(onAction).toHaveBeenCalledWith('move', expect.objectContaining({ id: 'o1' }));
  });

  it('checks a claimed payment inline: how and how much, then Confirm as Add payment saves it', async () => {
    const onAction = vi.fn();
    render(
      <Block
        order={order({ status: 'CUSTOMER_SAYS_PAID', paid: 0, balance: 350, paidBreakdown: [] })}
        busy={false}
        onAction={onAction}
      />,
    );
    const check = within(screen.getByRole('group', { name: 'Check payment for order 7' }));
    expect(check.getByText('Did ₹350.00 come in?')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Add payment' })).toBeNull();
    fireEvent.change(check.getByLabelText('Amount received'), { target: { value: '300' } });
    fireEvent.click(check.getByRole('button', { name: 'Confirm' }));
    await waitFor(() =>
      expect(confirm).toHaveBeenCalledWith(expect.objectContaining({ id: 'o1' }), {
        legs: [{ mode: 'UPI', amount: 300 }],
      }),
    );
    fireEvent.click(check.getByRole('button', { name: 'Not received' }));
    expect(onAction).toHaveBeenCalledWith('notReceived', expect.objectContaining({ id: 'o1' }));
  });

  it('a sent order on its own bill: Served, then Not served yet, Reprint KOT and bill in More', () => {
    const onAction = vi.fn();
    const sent = order({ status: 'SENT', billed: true, purchaseId: 'own1' });
    const { rerender } = render(<Block order={sent} busy={false} onAction={onAction} />);
    fireEvent.click(screen.getByRole('button', { name: 'Served' }));
    expect(onAction).toHaveBeenLastCalledWith('delivered', sent);
    more();
    fireEvent.click(screen.getByRole('menuitem', { name: 'Reprint KOT' }));
    expect(onAction).toHaveBeenLastCalledWith('reprintKot', sent);
    more();
    fireEvent.click(screen.getByRole('menuitem', { name: 'Reprint bill' }));
    expect(onAction).toHaveBeenLastCalledWith('reprintBill', sent);
    const served = { ...sent, deliveredAt: '2026-12-31T05:00:00Z' };
    rerender(<Block order={served} busy={false} onAction={onAction} />);
    expect(screen.getByText('Served')).toBeTruthy();
    more();
    fireEvent.click(screen.getByRole('menuitem', { name: 'Not served yet' }));
    expect(onAction).toHaveBeenLastCalledWith('undo', served);
  });

  it('an order already on the shared bill is one line: its lines are on the bill below', () => {
    const onAction = vi.fn();
    render(
      <Block
        order={order({ status: 'SENT', purchaseId: 'p1' })}
        onSharedBill
        busy={false}
        onAction={onAction}
      />,
    );
    expect(screen.getByText('On the bill below')).toBeTruthy();
    expect(screen.queryByRole('list', { name: 'Items' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Served' })).toBeNull();
    more();
    fireEvent.click(screen.getByRole('menuitem', { name: 'Reprint KOT' }));
    expect(onAction).toHaveBeenCalledWith('reprintKot', expect.objectContaining({ id: 'o1' }));
  });
});
