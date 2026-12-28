export interface ShopVoucher {
  code: string;
  percent: boolean;
  value: number;
  maxDiscount?: number | null;
  minimumBill?: number | null;
  startsOn?: string | null;
  endsOn?: string | null;
  usesLeft?: number | null;
  usedCount: number;
  usesPerCustomer?: number | null;
  active: boolean;
  showToCustomers: boolean;
  offerText?: string | null;
  /** Whether a bill could use it today. */
  running: boolean;
}

export interface ShopVoucherList {
  /** False when the shop's plan does not include vouchers. */
  available: boolean;
  /** The viewer owns a cafe with table QR ordering: only then is there a Vouchers tab. */
  manageable: boolean;
  vouchers: ShopVoucher[];
}

export interface NewShopVoucher {
  code: string;
  percent: boolean;
  value: number;
  maxDiscount?: number;
  minimumBill?: number;
  startsOn?: string;
  endsOn?: string;
  totalUses?: number;
  usesPerCustomer?: number;
  showToCustomers: boolean;
  offerText?: string;
}
