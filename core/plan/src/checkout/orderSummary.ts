import type { PlanOrderResultResponse } from '@inventory-platform/plan/types';
import { formatPlanDate } from '../ui/planDate';
import { formatRupees, staffYearsLabel } from '../ui/planPricing';

export interface SummaryRow {
  label: string;
  value: string;
  /** The total the shop paid; shown heavier. */
  strong?: boolean;
}

function credit(amount: number | null): string | null {
  return amount != null && amount > 0 ? `−${formatRupees(amount)}` : null;
}

/**
 * The money rows under the bought lines, formatted from what the API sent (discount, credits,
 * total, GST split, refund, valid-till). Nothing is calculated here. Shared by the result page and
 * the printed receipt so they never disagree.
 */
export function summaryRows(order: PlanOrderResultResponse): SummaryRow[] {
  const paid =
    order.result === 'SUCCESS' || order.result === 'PROCESSING' || order.result === 'REFUNDED';
  const rows: SummaryRow[] = [];
  const discount = credit(order.discountTotal);
  const wallet = credit(order.walletCredit);
  const upgrade = credit(order.upgradeCredit);
  if (discount) rows.push({ label: 'Discount', value: discount });
  if (wallet) rows.push({ label: 'Wallet credit', value: wallet });
  if (upgrade) rows.push({ label: 'Upgrade credit', value: upgrade });
  if (order.amount != null) {
    rows.push({
      label: paid ? 'Total paid' : 'Total',
      value: formatRupees(order.amount),
      strong: true,
    });
  }
  if (order.gstAmount != null && order.taxableAmount != null) {
    rows.push({ label: 'Taxable value', value: formatRupees(order.taxableAmount) });
    rows.push({
      label: order.gstRatePercent != null ? `GST (${order.gstRatePercent}%)` : 'GST',
      value: formatRupees(order.gstAmount),
    });
  }
  if (order.result === 'REFUNDED' && order.refundedAmount != null) {
    rows.push({ label: 'Refunded', value: formatRupees(order.refundedAmount) });
  }
  const validTill = order.result === 'SUCCESS' ? formatPlanDate(order.validTill) : null;
  if (validTill) {
    rows.push({ label: order.addOnOnly ? 'Valid till' : 'Plan valid till', value: validTill });
  }
  return rows;
}

/** One bought line as "Name × qty" (extra staff over years: "Name · 1 staff x 2 years"). */
export function lineLabel(line: { name: string; quantity: number; years?: number | null }): string {
  const staffYears = staffYearsLabel(line);
  return staffYears ? `${line.name} · ${staffYears}` : `${line.name} × ${line.quantity}`;
}

export function lineAmount(line: { lineTotal: number | null }): string {
  return line.lineTotal != null ? formatRupees(line.lineTotal) : '—';
}
