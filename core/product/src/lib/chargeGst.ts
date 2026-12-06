import type { ChargeGst } from '@inventory-platform/product/types';

/** The GST rates a fixed-rate charge may carry, as the server accepts them. */
export const CHARGE_GST_RATES = [5, 12, 18, 28, 40] as const;

/** Picker values: '' = not chosen (the vendor's usual applies), then each choice. */
export const CHARGE_GST_OPTIONS: readonly { value: string; label: string }[] = [
  { value: 'NONE', label: 'No GST' },
  { value: 'ITEM_RATES', label: "At the items' rates" },
  ...CHARGE_GST_RATES.map((rate) => ({ value: `FIXED:${rate}`, label: `At ${rate}%` })),
];

/** The picker value for a choice; '' for none chosen. */
export function chargeGstToValue(gst: ChargeGst | null | undefined): string {
  if (!gst) return '';
  if (gst.mode === 'FIXED') return gst.ratePct != null ? `FIXED:${Number(gst.ratePct)}` : '';
  return gst.mode;
}

/** The choice for a picker value; null for '' or anything unknown. */
export function chargeGstFromValue(value: string): ChargeGst | null {
  if (value === 'NONE' || value === 'ITEM_RATES') return { mode: value };
  const match = /^FIXED:(\d+)$/.exec(value);
  if (match) {
    const rate = Number(match[1]);
    if ((CHARGE_GST_RATES as readonly number[]).includes(rate)) {
      return { mode: 'FIXED', ratePct: rate };
    }
  }
  return null;
}

/** How a charge was taxed, in words; "No GST" for a missing choice (older bills). */
export function chargeGstLabel(gst: ChargeGst | null | undefined): string {
  const value = chargeGstToValue(gst);
  return CHARGE_GST_OPTIONS.find((o) => o.value === value)?.label ?? 'No GST';
}
