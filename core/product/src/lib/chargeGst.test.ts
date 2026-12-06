import { describe, expect, it } from 'vitest';
import {
  CHARGE_GST_OPTIONS,
  chargeGstFromValue,
  chargeGstLabel,
  chargeGstToValue,
} from './chargeGst';

describe('chargeGst', () => {
  it('round-trips every option', () => {
    for (const option of CHARGE_GST_OPTIONS) {
      expect(chargeGstToValue(chargeGstFromValue(option.value))).toBe(option.value);
    }
  });

  it('maps the choices the server takes', () => {
    expect(chargeGstFromValue('ITEM_RATES')).toEqual({ mode: 'ITEM_RATES' });
    expect(chargeGstFromValue('FIXED:18')).toEqual({ mode: 'FIXED', ratePct: 18 });
    expect(chargeGstFromValue('FIXED:7')).toBeNull();
    expect(chargeGstFromValue('')).toBeNull();
  });

  it('reads a missing choice as no GST, as older bills are', () => {
    expect(chargeGstLabel(null)).toBe('No GST');
    expect(chargeGstLabel({ mode: 'FIXED', ratePct: 5 })).toBe('At 5%');
    expect(chargeGstLabel({ mode: 'ITEM_RATES' })).toBe("At the items' rates");
  });
});
