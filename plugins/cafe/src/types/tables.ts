export type CafePaymentTiming = 'PAY_FIRST' | 'PAY_LAST';

export interface CafeTable {
  id: string;
  name: string;
  active: boolean;
  sortOrder: number;
  /** Secret in the printed QR. Regenerating it kills the old printed code. */
  qrToken: string;
  /** The full address the table's QR opens, built by the server. */
  orderUrl: string;
  createdAt: string;
  updatedAt: string;
}

export interface CafeTableInput {
  name?: string;
  active?: boolean;
  sortOrder?: number;
}

export interface CafeQrSettings {
  enabled: boolean;
  paymentTiming: CafePaymentTiming;
  showUpi: boolean;
  upiId: string | null;
  upiQrImageUrl: string | null;
  /** Missing from an older API, which means allowed. */
  multipleCustomersPerTable?: boolean;
  updatedAt: string | null;
}

export type CafeQrSettingsInput = Omit<
  CafeQrSettings,
  'updatedAt' | 'multipleCustomersPerTable'
> & { multipleCustomersPerTable: boolean };

export interface BoardSession {
  groupId: string;
  /** The open shared bill and its status; both null without one. */
  purchaseId: string | null;
  billStatus: string | null;
  customerName: string | null;
  openedAt: string;
  amountDue: number;
  amountPaid: number;
  /** Prepaid beyond the bill, to hand back; missing from an older API. */
  amountToReturn?: number;
  waitingCount: number;
  stalledCount: number;
  /** Held only by paid orders not yet delivered, so the table can be freed by hand. */
  paidOnly: boolean;
}

export interface BoardTable {
  id: string;
  name: string;
  active: boolean;
  /** Oldest first; none means the table is free. */
  sessions: BoardSession[];
}

export interface TableBoard {
  multipleCustomers: boolean;
  tables: BoardTable[];
}
