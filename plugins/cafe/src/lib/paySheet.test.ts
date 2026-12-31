/** @vitest-environment jsdom */
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  amountToCollect,
  paidMessage,
  payAmountText,
  payLines,
  payPayload,
  readPrintBill,
  savePrintBill,
  staysTaken,
  unsentCount,
} from './paySheet';

vi.mock('@inventory-platform/product', () => ({
  roundMoney: (n: number) => (Number.isFinite(n) ? Math.round(n * 100) / 100 : 0),
}));

describe('paySheet', () => {
  afterEach(() => window.localStorage.clear());

  it('collects the bill total when the guest paid nothing from the table', () => {
    expect(amountToCollect({ grandTotal: 860 })).toBe(860);
    expect(amountToCollect({ grandTotal: 195.499 })).toBe(195.5);
  });

  it("collects the API's amount on a bill the guest partly paid", () => {
    expect(amountToCollect({ grandTotal: 860, prepaidAmount: 300, amountToCollect: 560 })).toBe(
      560,
    );
    expect(amountToCollect({ grandTotal: 860, prepaidAmount: 0, amountToCollect: 860 })).toBe(860);
    expect(amountToCollect({ grandTotal: 860, prepaidAmount: 900, amountToCollect: 0 })).toBe(0);
    expect(amountToCollect({ grandTotal: 860, prepaidAmount: 900 })).toBe(0);
  });

  it('puts the whole amount on cash for Cash', () => {
    expect(payPayload('p1', 'CASH', 860)).toEqual({
      purchaseId: 'p1',
      status: 'COMPLETED',
      paymentMethod: 'CASH',
      cashAmount: 860,
      onlineAmount: 0,
      creditAmount: 0,
    });
  });

  it('puts the whole amount on online for Online', () => {
    expect(payPayload('p1', 'ONLINE', 360.5)).toEqual({
      purchaseId: 'p1',
      status: 'COMPLETED',
      paymentMethod: 'ONLINE',
      cashAmount: 0,
      onlineAmount: 360.5,
      creditAmount: 0,
    });
  });

  it('never sends credit, cash received or more than two decimals', () => {
    const payload = payPayload('p1', 'CASH', 10.006);
    expect(payload.cashAmount).toBe(10.01);
    expect(payload).not.toHaveProperty('creditPaidAmount');
    expect(payload).not.toHaveProperty('cashReceived');
  });

  it('writes whole rupees without paise and others with two', () => {
    expect(payAmountText(860)).toBe('₹860');
    expect(payAmountText(195.5)).toBe('₹195.50');
    expect(payAmountText(0)).toBe('₹0');
  });

  it('says which table paid how much and how', () => {
    expect(paidMessage('T2', 360, 'CASH')).toBe('T2 paid ₹360 · Cash');
    expect(paidMessage('Garden', 195.5, 'ONLINE')).toBe('Garden paid ₹195.50 · Online');
    // The table stays taken until the food is marked served (G6).
    expect(paidMessage('T1', 860, 'CASH', true)).toBe(
      'T1 paid ₹860 · Cash · mark Served when the food is out',
    );
  });

  it('knows from the board read after paying whether the guest keeps the table (G6)', () => {
    const board = (paidNotServed?: boolean) => ({
      multipleCustomers: true,
      tables: [
        {
          id: 't1',
          name: 'T1',
          active: true,
          sessions: [
            {
              groupId: 'g1',
              purchaseId: 'p1',
              billStatus: 'COMPLETED',
              customerName: null,
              openedAt: '',
              amountDue: 0,
              amountPaid: 0,
              waitingCount: 0,
              stalledCount: 0,
              paidOnly: true,
              paidNotServed,
            },
          ],
        },
      ],
    });
    expect(staysTaken(board(true), 'p1')).toBe(true);
    expect(staysTaken(board(true), 'other')).toBe(false);
    expect(staysTaken(board(false), 'p1')).toBe(false);
    expect(staysTaken(board(undefined), 'p1')).toBe(false);
    expect(staysTaken({ multipleCustomers: true, tables: [] }, 'p1')).toBe(false);
    expect(staysTaken(undefined, 'p1')).toBe(false);
  });

  it('lists name, quantity and amount, with extras and the note as the small line', () => {
    const lines = payLines([
      { name: 'Veg Thali', quantity: 2, totalAmount: 360 },
      {
        name: 'Pizza',
        quantity: 1,
        totalAmount: 250,
        extras: [{ name: 'Thin crust' }, { name: 'Paneer' }],
        note: ' no onion ',
      },
    ]);
    expect(lines).toEqual([
      { key: 'line-0', name: 'Veg Thali', quantity: 2, amount: 360, detail: '' },
      {
        key: 'line-1',
        name: 'Pizza',
        quantity: 1,
        amount: 250,
        detail: 'Thin crust · Paneer · no onion',
      },
    ]);
    expect(payLines(null)).toEqual([]);
  });

  it('carries no cost or profit onto a line', () => {
    const [line] = payLines([
      { name: 'Tea', quantity: 1, totalAmount: 20, costTotal: 5, profit: 15 } as never,
    ]);
    expect(Object.keys(line)).toEqual(['key', 'name', 'quantity', 'amount', 'detail']);
  });

  it('counts the lines the kitchen has not had in full', () => {
    expect(
      unsentCount([
        { quantity: 2, baseQuantity: 2, kotSentQuantity: 2 },
        { quantity: 2, baseQuantity: 2, kotSentQuantity: 1 },
        { quantity: 1, kotSentQuantity: null },
        { quantity: 1, baseQuantity: 1, kotSentQuantity: 3 },
      ]),
    ).toBe(2);
    expect(unsentCount(undefined)).toBe(0);
  });

  it('prints the bill until the device says otherwise, and remembers the choice', () => {
    expect(readPrintBill()).toBe(true);
    savePrintBill(false);
    expect(readPrintBill()).toBe(false);
    savePrintBill(true);
    expect(readPrintBill()).toBe(true);
  });

  it('keeps working when storage is blocked', () => {
    const blocked = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    const full = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('full');
    });
    expect(readPrintBill()).toBe(true);
    expect(() => savePrintBill(false)).not.toThrow();
    blocked.mockRestore();
    full.mockRestore();
  });
});
