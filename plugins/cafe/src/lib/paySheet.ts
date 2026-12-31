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
