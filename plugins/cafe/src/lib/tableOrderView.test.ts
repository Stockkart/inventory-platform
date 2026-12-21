import { describe, expect, it } from 'vitest';
import type { TableOrder } from '../types/tableOrders';
import { balanceText, groupByTable, orderTime, rupees, waitingCount } from './tableOrderView';

const order = (over: Partial<TableOrder>): TableOrder => ({
  id: 'o',
  orderNo: 1,
  tableId: 't1',
  tableName: 'Table 1',
  groupId: 'g',
  status: 'READY',
  customerName: 'A',
  customerPhone: '9',
  existingCustomerId: null,
  existingCustomerName: null,
  lines: [],
  amount: 100,
  paid: 0,
  balance: 100,
  holdState: 'live',
  rejectReason: null,
  createdAt: '',
  paidClaimedAt: null,
  purchaseId: null,
  ...over,
});

describe('tableOrderView', () => {
  it('says collect, return or settled from the server balance', () => {
    expect(balanceText({ balance: 40 })).toBe('Collect ₹40.00');
    expect(balanceText({ balance: -25.5 })).toBe('Return ₹25.50');
    expect(balanceText({ balance: 0 })).toBe('Settled');
    expect(rupees(7)).toBe('₹7.00');
  });

  it('groups orders by table, keeping first-seen order', () => {
    const groups = groupByTable([
      order({ id: 'a', tableId: 't2', tableName: 'Garden' }),
      order({ id: 'b', tableId: 't1' }),
      order({ id: 'c', tableId: 't2', tableName: 'Garden' }),
    ]);
    expect(groups.map((g) => [g.tableName, g.orders.map((o) => o.id)])).toEqual([
      ['Garden', ['a', 'c']],
      ['Table 1', ['b']],
    ]);
  });

  it('counts only orders still waiting on the cashier', () => {
    expect(
      waitingCount([
        order({ status: 'READY' }),
        order({ status: 'AWAITING_PAYMENT' }),
        order({ status: 'SENT' }),
        order({ status: 'REJECTED' }),
      ]),
    ).toBe(2);
  });

  it('shows the order time on the IST clock', () => {
    expect(orderTime('2026-12-21T13:51:00Z')).toBe('7:21 pm');
    expect(orderTime('')).toBe('');
  });
});
