import { describe, expect, it } from 'vitest';
import type { TableOrder } from '../types/tableOrders';
import {
  balanceText,
  groupByTable,
  orderTime,
  owesMoneyBack,
  paidBreakdownText,
  rupees,
  waitingIds,
} from './tableOrderView';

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
  paidBreakdown: [],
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

  it('lists only orders still waiting on the cashier', () => {
    expect(
      waitingIds([
        order({ id: 'a', status: 'READY' }),
        order({ id: 'b', status: 'AWAITING_PAYMENT' }),
        order({ id: 'c', status: 'SENT' }),
        order({ id: 'd', status: 'REJECTED' }),
      ]),
    ).toEqual(['a', 'b']);
  });

  it('lists how an order was paid, in the order the server sent', () => {
    expect(
      paidBreakdownText({
        paidBreakdown: [
          { mode: 'CASH', amount: 200 },
          { mode: 'UPI', amount: 260 },
        ],
      }),
    ).toBe('Cash ₹200.00 · UPI ₹260.00');
    expect(paidBreakdownText({ paidBreakdown: [] })).toBe('');
  });

  it('flags money to give back only when the order owes it or was rejected or sold out', () => {
    const base = { balance: 0, paid: 100, status: 'READY' as const, soldOut: false };
    expect(owesMoneyBack(base)).toBe(false);
    expect(owesMoneyBack({ ...base, balance: -30 })).toBe(true);
    expect(owesMoneyBack({ ...base, status: 'REJECTED' })).toBe(true);
    expect(owesMoneyBack({ ...base, soldOut: true })).toBe(true);
    expect(owesMoneyBack({ ...base, status: 'REJECTED', paid: 0 })).toBe(false);
  });

  it('shows the order time on the IST clock', () => {
    expect(orderTime('2026-12-21T13:51:00Z')).toBe('7:21 pm');
    expect(orderTime('')).toBe('');
  });
});
