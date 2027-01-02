import { describe, expect, it } from 'vitest';
import { tableMainAction } from './tableMainAction';

const line = (quantity: number, kotSentQuantity?: number) => ({ quantity, kotSentQuantity });

describe('tableMainAction (cafe-dine-in-ux C1)', () => {
  it('does not apply without a table', () => {
    expect(tableMainAction(false, { items: [line(1)], grandTotal: 100 })).toBeNull();
    expect(tableMainAction(false, null)).toBeNull();
  });

  it('has only "Add items" on an empty bill, or before the table has one', () => {
    expect(tableMainAction(true, null)).toEqual({ kind: 'add', label: 'Add items', caption: null });
    expect(tableMainAction(true, { items: [], grandTotal: 0 })?.kind).toBe('add');
  });

  it('sends to the kitchen while nothing was sent, with no caption', () => {
    expect(tableMainAction(true, { items: [line(2), line(1)], grandTotal: 300 })).toEqual({
      kind: 'send',
      label: 'KOT',
      caption: null,
    });
  });

  it('says how many items are new once part of the bill was sent', () => {
    const bill = { items: [line(1, 1), line(2, 2), line(1, 1), line(1)], grandTotal: 500 };
    expect(tableMainAction(true, bill)).toMatchObject({
      kind: 'send',
      caption: 'Sends 1 new item',
    });
    // A sent line whose quantity went up is new food too.
    const more = { items: [line(3, 1), line(1)], grandTotal: 500 };
    expect(tableMainAction(true, more)?.caption).toBe('Sends 2 new items');
  });

  it('counts in base units, as the kitchen does', () => {
    const half = { quantity: 1, baseQuantity: 2, unitFactor: 2, kotSentQuantity: 2 };
    expect(tableMainAction(true, { items: [half], grandTotal: 90 })?.kind).toBe('pay');
  });

  it('pays the amount due once everything is sent', () => {
    expect(tableMainAction(true, { items: [line(4, 4), line(1, 1)], grandTotal: 860 })).toEqual({
      kind: 'pay',
      label: 'Pay ₹860',
      caption: null,
      amount: 860,
    });
    expect(tableMainAction(true, { items: [line(1, 1)], grandTotal: 195.5 })?.label).toBe(
      'Pay ₹195.50',
    );
  });

  it('collects only what is left on a bill the guest partly paid from the table', () => {
    const bill = { items: [line(1, 1)], grandTotal: 500, prepaidAmount: 200, amountToCollect: 300 };
    expect(tableMainAction(true, bill)).toMatchObject({ kind: 'pay', label: 'Pay ₹300' });
  });

  it('closes a bill that is sent and has nothing due', () => {
    const prepaid = {
      items: [line(1, 1)],
      grandTotal: 500,
      prepaidAmount: 500,
      amountToCollect: 0,
    };
    expect(tableMainAction(true, prepaid)).toEqual({
      kind: 'close',
      label: 'Close bill',
      caption: null,
    });
    expect(tableMainAction(true, { items: [line(1, 1)], grandTotal: 0 })?.kind).toBe('close');
  });

  it('sends a cancellation when a sent item was cut and nothing is new', () => {
    expect(tableMainAction(true, { items: [line(1, 2)], grandTotal: 100 })).toEqual({
      kind: 'send',
      label: 'Send cancellation',
      caption: null,
    });
    // Even when the cut emptied the bill.
    expect(tableMainAction(true, { items: [line(0, 1)], grandTotal: 0 })?.label).toBe(
      'Send cancellation',
    );
  });

  describe('pay first (QR ordering "Before cooking")', () => {
    it('pays first while items are unsent, and the pay sheet sends them', () => {
      expect(tableMainAction(true, { items: [line(2), line(1)], grandTotal: 300 }, true)).toEqual({
        kind: 'pay',
        label: 'Pay ₹300',
        caption: 'Pay first: the kitchen ticket prints after payment',
        amount: 300,
        sends: true,
      });
    });

    it('still sends new items when nothing is left to collect', () => {
      const prepaid = { items: [line(1)], grandTotal: 200, prepaidAmount: 200, amountToCollect: 0 };
      expect(tableMainAction(true, prepaid, true)?.kind).toBe('send');
    });

    it('keeps Add items on an empty bill and Pay once everything is sent', () => {
      expect(tableMainAction(true, null, true)?.kind).toBe('add');
      expect(tableMainAction(true, { items: [line(1, 1)], grandTotal: 120 }, true)).toMatchObject({
        kind: 'pay',
        label: 'Pay ₹120',
        caption: null,
      });
    });
  });
});
