import type { ChargeGst } from '@inventory-platform/product/types';

/** The GST rates a fixed-rate charge may carry, as the server accepts them. */
export const CHARGE_GST_RATES = [5, 12, 18, 28, 40] as const;

/** Recorded on the bill, but not part of the invoice total and not taxed. */
export const OFF_INVOICE_OPTION = { value: 'OFF_INVOICE', label: 'Not on invoice (recorded only)' };

/**
 * The choices for a charge on a taxable bill: on the invoice (and so taxed, at the items' rates
 * or a fixed rate), or recorded only. "On invoice, no GST" is not offered: a charge on a tax
 * invoice is taxed; older bills that carry it still read as such (see {@link chargeGstLabel}).
 */
export const CHARGE_GST_OPTIONS: readonly { value: string; label: string }[] = [
  { value: 'ITEM_RATES', label: "On invoice · items' rates" },
  ...CHARGE_GST_RATES.map((rate) => ({ value: `FIXED:${rate}`, label: `On invoice · ${rate}%` })),
  OFF_INVOICE_OPTION,
];

/** The choices when the bill carries no GST at all (a shop without a GSTIN). */
export const CHARGE_PLAIN_OPTIONS: readonly { value: string; label: string }[] = [
  { value: 'NONE', label: 'On invoice' },
  OFF_INVOICE_OPTION,
];

/** The options for a picker, by whether the bill carries GST. */
export function chargeGstOptions(taxable: boolean): readonly { value: string; label: string }[] {
  return taxable ? CHARGE_GST_OPTIONS : CHARGE_PLAIN_OPTIONS;
}

/** The picker value for a choice; '' for none chosen. */
export function chargeGstToValue(gst: ChargeGst | null | undefined): string {
  if (!gst) return '';
  if (gst.mode === 'FIXED') return gst.ratePct != null ? `FIXED:${Number(gst.ratePct)}` : '';
  return gst.mode;
}

/** The choice for a picker value; null for '' or anything unknown. */
export function chargeGstFromValue(value: string): ChargeGst | null {
  if (value === 'NONE' || value === 'ITEM_RATES' || value === 'OFF_INVOICE') return { mode: value };
  const match = /^FIXED:(\d+)$/.exec(value);
  if (match) {
    const rate = Number(match[1]);
    if ((CHARGE_GST_RATES as readonly number[]).includes(rate)) {
      return { mode: 'FIXED', ratePct: rate };
    }
  }
  return null;
}

/** Whether a charge with this choice is part of the invoice total (none chosen = yes). */
export function chargeOnInvoice(gst: ChargeGst | null | undefined): boolean {
  return gst?.mode !== 'OFF_INVOICE';
}

/** How a charge was handled, in words; a missing choice (older bills) is on the invoice, no GST. */
export function chargeGstLabel(gst: ChargeGst | null | undefined): string {
  if (!gst || gst.mode === 'NONE') return 'On invoice · no GST';
  if (gst.mode === 'OFF_INVOICE') return 'Not on invoice';
  if (gst.mode === 'ITEM_RATES') return "On invoice · items' rates";
  return gst.ratePct != null ? `On invoice · ${Number(gst.ratePct)}%` : 'On invoice';
}
