import { describe, expect, it } from 'vitest';
import { refundLineKey, refundRow } from './refundRow';

describe('refundRow', () => {
  it('names a stock line by its lot', () => {
    expect(refundRow('inventory:lot-1', 2)).toEqual({ inventoryId: 'lot-1', quantity: 2 });
  });

  it('names a cooked dish by its sellable ref', () => {
    expect(refundRow('menu:m1@half', 1)).toEqual({ sellableRef: 'menu:m1@half', quantity: 1 });
  });

  it('names the line too when the bill holds two of one dish', () => {
    expect(refundRow('menu:naan', 1, 'qr:b:0')).toEqual({
      sellableRef: 'menu:naan',
      lineRef: 'qr:b:0',
      quantity: 1,
    });
  });
});

describe('refundLineKey', () => {
  const naan = (lineRef?: string) => ({ sellableRef: 'menu:naan', lineRef, name: 'Naan' });

  it('keeps two lines of one dish apart', () => {
    expect(refundLineKey(naan('qr:a:0'), 0)).not.toBe(refundLineKey(naan('qr:b:0'), 1));
  });

  it('is the sellable ref for a line with no line ref', () => {
    expect(refundLineKey(naan(), 0)).toBe('menu:naan');
  });

  it('falls back to the position when the line names nothing', () => {
    expect(refundLineKey({ name: 'Loose' }, 3)).toBe('line-3');
  });
});
