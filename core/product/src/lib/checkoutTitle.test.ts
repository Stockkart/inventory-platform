import { describe, expect, it } from 'vitest';
import { checkoutTitle } from './checkoutTitle';

describe('checkoutTitle (cafe-dine-in-ux D1)', () => {
  it('names the invoice, and the token when there is one', () => {
    expect(checkoutTitle('A12', null)).toBe('Invoice #A12');
    expect(checkoutTitle('A12', 9)).toBe('Invoice #A12 · Token #9');
  });

  it('never says "#null" for a bill with no invoice number yet', () => {
    expect(checkoutTitle(null, 9)).toBe('Token #9');
    expect(checkoutTitle(undefined, null)).toBe('Bill');
    expect(checkoutTitle('', undefined)).toBe('Bill');
  });
});
