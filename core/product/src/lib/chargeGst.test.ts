import { describe, expect, it } from 'vitest';
import {
  CHARGE_GST_OPTIONS,
  CHARGE_PLAIN_OPTIONS,
  chargeGstFromValue,
  chargeGstLabel,
  chargeGstOptions,
  chargeGstToValue,
  chargeOnInvoice,
} from './chargeGst';

describe('chargeGst', () => {
  it('round-trips every option, taxable and plain', () => {
    for (const option of [...CHARGE_GST_OPTIONS, ...CHARGE_PLAIN_OPTIONS]) {
      expect(chargeGstToValue(chargeGstFromValue(option.value))).toBe(option.value);
    }
  });

  it('offers taxed-or-recorded on a taxable bill, on-or-off on a plain one', () => {
    expect(chargeGstOptions(true).map((o) => o.value)).toEqual([
      'ITEM_RATES',
      'FIXED:5',
      'FIXED:12',
      'FIXED:18',
      'FIXED:28',
      'FIXED:40',
      'OFF_INVOICE',
    ]);
    expect(chargeGstOptions(false).map((o) => o.value)).toEqual(['NONE', 'OFF_INVOICE']);
  });

  it('maps the choices the server takes', () => {
    expect(chargeGstFromValue('ITEM_RATES')).toEqual({ mode: 'ITEM_RATES' });
    expect(chargeGstFromValue('FIXED:18')).toEqual({ mode: 'FIXED', ratePct: 18 });
    expect(chargeGstFromValue('OFF_INVOICE')).toEqual({ mode: 'OFF_INVOICE' });
    expect(chargeGstFromValue('FIXED:7')).toBeNull();
    expect(chargeGstFromValue('')).toBeNull();
  });

  it('knows which charges are on the invoice', () => {
    expect(chargeOnInvoice(null)).toBe(true);
    expect(chargeOnInvoice({ mode: 'NONE' })).toBe(true);
    expect(chargeOnInvoice({ mode: 'FIXED', ratePct: 18 })).toBe(true);
    expect(chargeOnInvoice({ mode: 'OFF_INVOICE' })).toBe(false);
  });

  it('describes a choice, reading a missing one as on the invoice with no GST (older bills)', () => {
    expect(chargeGstLabel(null)).toBe('On invoice · no GST');
    expect(chargeGstLabel({ mode: 'FIXED', ratePct: 5 })).toBe('On invoice · 5%');
    expect(chargeGstLabel({ mode: 'ITEM_RATES' })).toBe("On invoice · items' rates");
    expect(chargeGstLabel({ mode: 'OFF_INVOICE' })).toBe('Not on invoice');
  });
});
