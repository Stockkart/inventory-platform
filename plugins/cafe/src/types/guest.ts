import type { CafePaymentTiming } from './tables';
import type { TableOrderStatus } from './tableOrders';

export interface GuestPortion {
  id: string;
  name: string;
  price: number;
}

export interface GuestMenuItem {
  /** Send back as the line's `sellableRef`; with a portion, `<sellableRef>@<portion id>`. */
  sellableRef: string;
  name: string;
  /** Null when the item has portions. */
  price: number | null;
  portions: GuestPortion[] | null;
  soldOut: boolean;
}

export interface GuestMenuSection {
  title: string;
  items: GuestMenuItem[];
}

export interface GuestMenu {
  shopName: string;
  tableName: string;
  pricesIncludeGst: boolean;
  paymentTiming: CafePaymentTiming;
  upiId: string | null;
  upiQrImageUrl: string | null;
  /** One customer per table, and someone holds this one. Absent from an older API. */
  tableTaken?: boolean;
  sections: GuestMenuSection[];
}

export interface GuestOrderLine {
  name: string;
  quantity: number;
  unitPrice: number;
  /** The server's line total; the page never multiplies. */
  lineTotal: number;
  note: string | null;
}

/** A guest's own order. Amounts are the server's; the page never adds prices up. */
export interface GuestOrder {
  id: string;
  orderNo: number;
  tableName: string;
  status: TableOrderStatus;
  lines: GuestOrderLine[];
  amount: number;
  paid: number;
  balance: number;
  /** What the guest pays for this order, as the server words it. */
  payAmount: number;
  /** You paid but an item sold out first; the cashier refunds. */
  soldOut: boolean;
  createdAt: string;
  /** Only on the order that opened the session; keep it, it is how this phone finds its orders. */
  groupSecret: string | null;
}

export interface GuestPlaceOrderInput {
  name: string;
  phone: string;
  lines: { sellableRef: string; quantity: number; note?: string }[];
}
