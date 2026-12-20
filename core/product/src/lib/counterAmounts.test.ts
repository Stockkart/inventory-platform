import { describe, expect, it } from 'vitest';
import { counterAmounts } from './counterAmounts';

describe('counterAmounts', () => {
  it('uses the grand total on a normal bill', () => {
    expect(counterAmounts({ grandTotal: 300 })).toEqual({
      hasPrepaid: false,
      toCollect: 300,
      toReturn: 0,
    });
  });
  it('collects amountToCollect on a QR bill with prepaid', () => {
    const r = counterAmounts({ grandTotal: 300, prepaidAmount: 200, amountToCollect: 100 });
    expect(r).toEqual({ hasPrepaid: true, toCollect: 100, toReturn: 0 });
  });
  it('stays settleable when fully prepaid', () => {
    const r = counterAmounts({ grandTotal: 300, prepaidAmount: 300, amountToCollect: 0 });
    expect(r).toEqual({ hasPrepaid: true, toCollect: 0, toReturn: 0 });
  });
  it('shows the return on an overpaid bill', () => {
    const r = counterAmounts({
      grandTotal: 300,
      prepaidAmount: 500,
      balanceDue: -200,
      amountToCollect: 0,
      amountToReturn: 200,
    });
    expect(r).toEqual({ hasPrepaid: true, toCollect: 0, toReturn: 200 });
  });
  it('handles no data', () => {
    expect(counterAmounts(null).toCollect).toBe(0);
  });
});
