import type { CafeKot } from './kot';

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
}

/** One guest order in the cashier's queue. Every amount is the server's. */
export interface TableOrder {
  id: string;
  orderNo: number;
  tableId: string;
  tableName: string;
  groupId: string;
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
  holdState: TableOrderHoldState;
  rejectReason: string | null;
  createdAt: string;
  paidClaimedAt: string | null;
  purchaseId: string | null;
  /** SENT but the bill write did not finish: the cashier retries the KOT or rejects. */
  kotPending: boolean;
  /** Paid, but the stock went first: refund what was paid. */
  soldOut: boolean;
}

export interface TableGroup {
  id: string;
  tableId: string;
  tableName: string;
  customerName: string;
  customerPhone: string;
  purchaseId: string | null;
  /** Paid up front on orders the bill does not carry yet. */
  prepaidAmount: number | null;
  /** What is still due on the group's bill; null until the group has a bill. */
  balanceDue: number | null;
}

export type PaymentMode = 'CASH' | 'UPI' | 'BANK' | 'CARD';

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
}
