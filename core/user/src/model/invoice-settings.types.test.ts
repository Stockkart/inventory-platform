import { describe, expect, it } from 'vitest';
import { INVOICE_FIELD_TOGGLES } from './invoice-settings.types';

describe('INVOICE_FIELD_TOGGLES', () => {
  it('lets the shop switch Customer paid and Amount refund off, with the money lines', () => {
    expect(INVOICE_FIELD_TOGGLES).toContainEqual({
      key: 'showCashReceived',
      label: 'Customer paid and amount refund',
      group: 'money',
    });
  });

  it('has one toggle per key', () => {
    const keys = INVOICE_FIELD_TOGGLES.map((t) => t.key);
    expect(new Set(keys).size).toBe(keys.length);
  });
});
