import { describe, expect, it } from 'vitest';
import { refundRow } from './refundRow';

describe('refundRow', () => {
  it('names a stock line by its lot', () => {
    expect(refundRow('inventory:lot-1', 2)).toEqual({ inventoryId: 'lot-1', quantity: 2 });
  });

  it('names a cooked dish by its sellable ref', () => {
    expect(refundRow('menu:m1@half', 1)).toEqual({ sellableRef: 'menu:m1@half', quantity: 1 });
  });
});
