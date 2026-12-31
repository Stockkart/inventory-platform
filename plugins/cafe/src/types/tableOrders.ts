import type { CafeKot, CafeOrderType } from './kot';

export type TableOrderStatus =
  | 'AWAITING_PAYMENT'
  | 'CUSTOMER_SAYS_PAID'
  | 'READY'
  | 'SENT'
  | 'REJECTED';

export type TableOrderHoldState = 'live' | 'expired' | 'none';

export interface TableOrderLine {
  sellableRef: string;
  name: string;
  quantity: number;
  unitPrice: number;
  /** The server's line total; the card never multiplies. */
  lineTotal: number;
  note: string | null;
  /** Extras chosen on the line, in group-then-option order; their price is inside the line. */
  extras?: { name: string; price: number }[] | null;
}

/** One guest order in the cashier's queue. Every amount is the server's. */
export interface TableOrder {
  /** The voucher the customer applied, and what it takes off (already out of `amount`). */
  voucherCode?: string | null;
  voucherDiscount?: number | null;
  id: string;
  orderNo: number;
  tableId: string;
  tableName: string;
  groupId: string;
  /** What the guest chose. Absent from an older API. */
  orderType?: CafeOrderType;
  status: TableOrderStatus;
  customerName: string;
  customerPhone: string;
  existingCustomerId: string | null;
  existingCustomerName: string | null;
  lines: TableOrderLine[];
  amount: number;
  paid: number;
  /** amount - paid. Positive: collect that much more. Negative: return that much. */
  balance: number;
  /** How `paid` was paid, by mode. Never negative, always sums to `paid`. */
  paidBreakdown: TableOrderPaidPart[];
  holdState: TableOrderHoldState;
  rejectReason: string | null;
  createdAt: string;
  paidClaimedAt: string | null;
  /** The last payment the cashier recorded: how and when (cafe-dine-in-ux G5); missing from an older API. */
  lastPaymentMode?: string | null;
  lastPaidAt?: string | null;
  purchaseId: string | null;
  /** When it was marked delivered; null or absent while cooking. */
  deliveredAt?: string | null;
  /** Its bill is completed. */
  billed?: boolean;
  /** That bill's invoice number; missing from an older API. */
  invoiceNo?: string | null;
  /** SENT but the bill write did not finish: the cashier retries the KOT or rejects. */
  kotPending: boolean;
  /** Paid, but the stock went first: refund what was paid. */
  soldOut: boolean;
}

/** What a Served press or its undo did (cafe-dine-in-ux F3). */
/** Someone who can be picked as a table's captain (cafe-dine-in-ux I6). */
export interface CaptainPerson {
  name: string;
  /** An employee (HR), else one of the shop's logins. */
  kind: 'EMPLOYEE' | 'LOGIN';
}

/** `GET cafe/captain-choices`. */
export interface CaptainChoices {
  /** Sorted by name, one entry per name. */
  people: CaptainPerson[];
  /** The shop's last captains, newest first; may be typed names that are on no list. */
  recent: string[];
}

export interface TableServed {
  groupId: string;
  /** The guest's last Served press after the call; null when there is none to undo. */
  servedAt: string | null;
  /** Counter kitchen rounds marked (or taken back). */
  rounds: number;
  /** Phone orders delivered (or taken back). */
  orders: number;
}

export interface TableGroup {
  id: string;
  tableId: string;
  tableName: string;
  /** A counter session may have neither. */
  customerName: string | null;
  customerPhone: string | null;
  purchaseId: string | null;
  openedAt: string;
}

export type PaymentMode = 'CASH' | 'UPI' | 'BANK' | 'CARD';

export interface TableOrderPaidPart {
  mode: PaymentMode;
  amount: number;
}

/** One part of a payment: cash, or one online mode. */
export interface TableOrderPaymentLeg {
  mode: PaymentMode;
  amount: number;
}

/** Add payment: one leg, or cash plus one other mode, saved together. */
export interface TableOrderPayInput {
  legs: TableOrderPaymentLeg[];
  /** Optional: cash the customer handed over for the cash leg. The API works out the change. */
  cashReceived?: number;
}

export interface TableOrderPaymentInput {
  mode: PaymentMode;
  amount: number;
  reason?: string;
}

export interface TableOrderEditLine {
  sellableRef: string;
  quantity: number;
  note?: string | null;
}

export interface TableOrderKotResult {
  order: TableOrder;
  tickets: CafeKot[];
  purchaseId: string;
  /** The ticket went through but the bill did not; the order stays on the queue to retry. */
  billError?: string | null;
}

/** Sent orders of the last 24 hours. */
export interface TableOrderKitchen {
  cooking: TableOrder[];
  delivered: TableOrder[];
}
