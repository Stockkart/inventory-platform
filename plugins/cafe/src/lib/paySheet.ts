import { roundMoney } from '@inventory-platform/product';
import type {
  CartResponse,
  CheckoutItemResponse,
  UpdateCartStatusDto,
} from '@inventory-platform/product/types';
import type { TableBoard } from '../types/tables';

/** The two tenders the pay sheet takes in one tap (cafe-dine-in-ux B2). */
export type PayTender = 'CASH' | 'ONLINE';

export const TENDER_LABEL: Record<PayTender, string> = { CASH: 'Cash', ONLINE: 'Online' };

type BillAmounts = Pick<CartResponse, 'grandTotal' | 'prepaidAmount' | 'amountToCollect'>;

/**
 * What the counter collects on the bill, as the payment page reads it: the API's amount to
 * collect on a bill the guest partly paid from the table, else the bill's total (B-R4).
 */
export function amountToCollect(bill: BillAmounts): number {
  const toCollect = bill.prepaidAmount != null ? bill.amountToCollect ?? 0 : bill.grandTotal;
  return roundMoney(toCollect ?? 0);
}

/** The payment page's request for one tender taking the whole amount (B-R3, B7). */
export function payPayload(
  purchaseId: string,
  tender: PayTender,
  amount: number,
): UpdateCartStatusDto {
  const whole = roundMoney(amount);
  return {
    purchaseId,
    status: 'COMPLETED',
    paymentMethod: tender,
    cashAmount: tender === 'CASH' ? whole : 0,
    onlineAmount: tender === 'ONLINE' ? whole : 0,
    creditAmount: 0,
  };
}

/** "₹860" for whole rupees, "₹195.50" otherwise. */
export function payAmountText(amount: number): string {
  const rounded = roundMoney(amount);
  return `₹${Number.isInteger(rounded) ? rounded : rounded.toFixed(2)}`;
}

/**
 * The message after a payment: "T2 paid ₹360 · Cash" (B5); "T1 paid ₹860 · Cash · mark Served
 * when the food is out" when the guest keeps the table because their food is still out (G6).
 */
export function paidMessage(
  tableName: string,
  amount: number,
  tender: PayTender,
  staysTaken = false,
): string {
  const paid = `${tableName} paid ${payAmountText(amount)} · ${TENDER_LABEL[tender]}`;
  return staysTaken ? `${paid} · mark Served when the food is out` : paid;
}

/** The board after a payment still holds the bill's guest, paid and not served (G1, G6). */
export function staysTaken(board: TableBoard | undefined, purchaseId: string): boolean {
  return (board?.tables ?? []).some((t) =>
    t.sessions.some((s) => s.purchaseId === purchaseId && s.paidNotServed === true),
  );
}

export interface PaySheetLine {
  key: string;
  name: string;
  quantity: number;
  amount: number;
  /** Extras and the kitchen note, small under the name; empty when the line has neither. */
  detail: string;
}

type BillItem = Pick<CheckoutItemResponse, 'name' | 'quantity' | 'totalAmount' | 'extras' | 'note'>;

/** The bill's lines as the sheet lists them. No cost or profit (B8). */
export function payLines(items: BillItem[] | null | undefined): PaySheetLine[] {
  return (items ?? []).map((item, index) => ({
    key: `line-${index}`,
    name: item.name,
    quantity: item.quantity,
    amount: item.totalAmount,
    detail: [...(item.extras ?? []).map((extra) => extra.name), item.note?.trim() ?? '']
      .filter(Boolean)
      .join(' · '),
  }));
}

/** Lines the kitchen has not been sent in full, the same test the bill view uses. */
export function unsentCount(
  items:
    | Pick<CheckoutItemResponse, 'quantity' | 'baseQuantity' | 'kotSentQuantity'>[]
    | null
    | undefined,
): number {
  return (items ?? []).filter(
    (item) => (item.kotSentQuantity ?? 0) < (item.baseQuantity ?? item.quantity),
  ).length;
}

const PRINT_KEY = 'stockkart.cafe.paySheet.printBill';

function store(): Storage | null {
  try {
    return typeof window === 'undefined' ? null : window.localStorage;
  } catch {
    // Private mode or blocked storage: the sheet works, it just forgets next time.
    return null;
  }
}

/** The device's "Print bill" choice; on until someone switches it off (B4). */
export function readPrintBill(): boolean {
  try {
    return store()?.getItem(PRINT_KEY) !== 'off';
  } catch {
    return true;
  }
}

export function savePrintBill(on: boolean): void {
  try {
    store()?.setItem(PRINT_KEY, on ? 'on' : 'off');
  } catch {
    // A full or blocked storage only loses the reminder.
  }
}

/** What the cashier typed in "Cash received"; null when blank or not a sum of money. */
export function parseCash(text: string): number | null {
  const cleaned = text.replace(/[₹,\s]/g, '');
  if (!cleaned || !/^\d+(\.\d{0,2})?$/.test(cleaned)) return null;
  return roundMoney(Number(cleaned));
}

/**
 * The quick notes beside "Cash received" for a bill of `amount`: the next round ₹50, ₹100, ₹500
 * and ₹2000 above it, at most three, smallest first ("₹860" → ₹900, ₹1000, ₹2000).
 */
export function cashQuickAmounts(amount: number): number[] {
  const due = roundMoney(amount);
  if (due <= 0) return [];
  const up = (step: number) => Math.ceil(due / step) * step;
  const picks = [up(50), up(100), up(500), up(2000)].filter((n) => n > due);
  return [...new Set(picks)].sort((a, b) => a - b).slice(0, 3);
}

/** Change to hand back for cash received; negative when the cash is short. */
export function changeDue(amount: number, received: number): number {
  return roundMoney(received - roundMoney(amount));
}

export interface BreakdownRow {
  label: string;
  amount: number;
  /** "Total" and "To collect" stand out; the rest are plain. */
  strong?: boolean;
}

type BreakdownBill = Pick<
  CartResponse,
  | 'subTotal'
  | 'taxTotal'
  | 'sgstAmount'
  | 'cgstAmount'
  | 'saleAdditionalDiscountTotal'
  | 'grandTotal'
  | 'deliveryCharge'
  | 'otherCharges'
  | 'chargesTax'
  | 'prepaidAmount'
  | 'amountToCollect'
> & { items?: Pick<CheckoutItemResponse, 'sgst' | 'cgst'>[] | null };

/** "2.5" when every taxed line has one rate, else null (the row then has no rate). */
function oneRate(items: BreakdownBill['items'], key: 'sgst' | 'cgst'): string | null {
  const rates = new Set(
    (items ?? [])
      .map((item) => item?.[key]?.trim())
      .filter((rate): rate is string => !!rate && Number(rate) > 0),
  );
  return rates.size === 1 ? [...rates][0] : null;
}

const withRate = (kind: string, rate: string | null) => (rate ? `${kind} ${rate}%` : kind);
const some = (n: number | null | undefined) => Math.abs(n ?? 0) >= 0.005;

/**
 * The bill as the pay sheet adds it up (I10), in the payment page's order: subtotal, charges,
 * CGST and SGST (else one Tax row), extra discount, round off, total; then, for a bill the guest
 * partly paid at the table, what was paid and what is left to collect. Rows that are zero are left out.
 */
export function billBreakdown(bill: BreakdownBill): BreakdownRow[] {
  const rows: BreakdownRow[] = [{ label: 'Subtotal', amount: bill.subTotal ?? 0 }];
  if (some(bill.deliveryCharge))
    rows.push({ label: 'Delivery charge', amount: bill.deliveryCharge ?? 0 });
  if (some(bill.otherCharges))
    rows.push({ label: 'Other charges', amount: bill.otherCharges ?? 0 });
  const cgst = bill.cgstAmount ?? 0;
  const sgst = bill.sgstAmount ?? 0;
  if (some(cgst) || some(sgst)) {
    if (some(cgst))
      rows.push({ label: withRate('CGST', oneRate(bill.items, 'cgst')), amount: cgst });
    if (some(sgst))
      rows.push({ label: withRate('SGST', oneRate(bill.items, 'sgst')), amount: sgst });
    const rest = roundMoney((bill.taxTotal ?? 0) - cgst - sgst);
    if (some(rest)) rows.push({ label: 'Other tax', amount: rest });
  } else if (some(bill.taxTotal)) {
    rows.push({ label: 'Tax', amount: bill.taxTotal ?? 0 });
  }
  const extra = bill.saleAdditionalDiscountTotal ?? 0;
  if (some(extra)) {
    rows.push(
      extra > 0 ? { label: 'Discount', amount: -extra } : { label: 'Markup', amount: -extra },
    );
  }
  // Whatever the rows above leave between them and the bill's total, so the column adds up.
  const roundOff = roundMoney(
    (bill.grandTotal ?? 0) - rows.reduce((sum, row) => sum + row.amount, 0),
  );
  if (some(roundOff)) rows.push({ label: 'Round off', amount: roundOff });
  rows.push({ label: 'Total', amount: bill.grandTotal ?? 0, strong: true });
  if (bill.prepaidAmount != null && some(bill.prepaidAmount)) {
    rows.push({ label: 'Paid at the table', amount: -(bill.prepaidAmount ?? 0) });
    rows.push({ label: 'To collect', amount: bill.amountToCollect ?? 0, strong: true });
  }
  return rows;
}

/** "₹42.86", "−₹5", always two decimals for paise so a column of money lines up. */
export function breakdownAmountText(amount: number): string {
  const rounded = roundMoney(amount);
  const text = `₹${Math.abs(rounded).toFixed(2)}`;
  return rounded < 0 ? `−${text}` : text;
}
