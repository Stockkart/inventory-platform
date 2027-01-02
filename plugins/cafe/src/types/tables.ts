import type { ThemeAccent } from '@inventory-platform/ui-kit';

/** Before cooking, after eating, or any time (the guest or cashier picks). */
export type CafePaymentTiming = 'PAY_FIRST' | 'PAY_LAST' | 'PAY_ANY';

export interface CafeTable {
  id: string;
  name: string;
  active: boolean;
  sortOrder: number;
  /** The card's colour on Dine In; missing or null keeps the app's own. */
  color?: ThemeAccent | null;
  /** The shop's table-less QR (cafe Shop QR); missing from an older API. */
  shopQr?: boolean;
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
  /** Empty goes back to the app's own colour. */
  color?: ThemeAccent | '';
}

export interface CafeQrSettings {
  enabled: boolean;
  paymentTiming: CafePaymentTiming;
  showUpi: boolean;
  upiId: string | null;
  upiQrImageUrl: string | null;
  /** The scanner picture uploaded like a menu photo; shown to guests instead of the link. */
  upiQrPhotoKey?: string | null;
  /**
   * The shop's logo on the guest menu, uploaded like a menu photo (cafe menu logo). On a save,
   * left out or null keeps it and empty removes it.
   */
  logoPhotoKey?: string | null;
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
  /** Who serves the table; null or absent until picked. */
  captainName?: string | null;
  openedAt: string;
  amountDue: number;
  amountPaid: number;
  /** Prepaid beyond the bill, to hand back; missing from an older API. */
  amountToReturn?: number;
  waitingCount: number;
  stalledCount: number;
  /** Held only by paid food not yet delivered, so the table can be freed by hand. */
  paidOnly: boolean;
  /** Lines the guest has, on the bill and on orders not on it; missing from an older API. */
  itemCount?: number;
  /** Bill lines the kitchen has not been sent; missing from an older API. */
  unsentCount?: number;
  /** Phone orders in the kitchen and not delivered; missing from an older API. */
  cookingCount?: number;
  /**
   * Food with the kitchen: counter rounds not marked served plus `cookingCount` (cafe-dine-in-ux
   * F3). Missing from an older API, which has no Served step.
   */
  inKitchenCount?: number;
  /** The last Served press, which "Not served yet" takes back; null or missing when none. */
  servedAt?: string | null;
  /** Orders this guest placed from a phone (F2); missing from an older API. */
  phoneOrderCount?: number;
  /**
   * The shared bill is paid and food is still out, so the guest keeps the table until Served or
   * Free table (cafe-dine-in-ux G1, G2). Missing from an older API, which frees the table on pay.
   */
  paidNotServed?: boolean;
  /** The last payment: how (CASH, ONLINE, UPI, CARD, CREDIT…), when and how much (G5). */
  lastPaymentMode?: string | null;
  lastPaymentAt?: string | null;
  lastPaymentAmount?: number | null;
  /** When a guest said they paid, on an order the cashier has not checked yet (G5). */
  paidClaimedAt?: string | null;
  /** A Shop QR guest's token (cafe Shop QR); null at a table, missing from an older API. */
  tokenNo?: string | null;
}

export interface BoardTable {
  id: string;
  name: string;
  active: boolean;
  color?: ThemeAccent | null;
  /** The Shop QR: its sessions are the guests with no table yet (cafe Shop QR). */
  shopQr?: boolean;
  /** Oldest first; none means the table is free. */
  sessions: BoardSession[];
}

export interface TableBoard {
  multipleCustomers: boolean;
  tables: BoardTable[];
  /** The server's clock when the board was read; cards count minutes from it. Missing on an older API. */
  serverTime?: string;
}
