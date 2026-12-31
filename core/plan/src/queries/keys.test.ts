import { describe, expect, it } from 'vitest';
import { isPlanDataExceptQuote, planKeys } from './keys';

describe('isPlanDataExceptQuote', () => {
  it('matches plan queries but not cart quotes', () => {
    expect(isPlanDataExceptQuote({ queryKey: planKeys.wallet() })).toBe(true);
    expect(isPlanDataExceptQuote({ queryKey: planKeys.shopStatus('s1') })).toBe(true);
    expect(isPlanDataExceptQuote({ queryKey: planKeys.quote({ addOns: [] }) })).toBe(false);
    expect(isPlanDataExceptQuote({ queryKey: planKeys.quotes() })).toBe(false);
  });

  it('ignores other domains', () => {
    expect(isPlanDataExceptQuote({ queryKey: ['product', 'list'] })).toBe(false);
  });
});

describe('planKeys.orderResult', () => {
  it('is per order under the plan prefix, so plan invalidation refreshes it', () => {
    expect(planKeys.orderResult('o1')).toEqual(['plan', 'order-result', 'o1']);
    expect(isPlanDataExceptQuote({ queryKey: planKeys.orderResult('o1') })).toBe(true);
  });
});
