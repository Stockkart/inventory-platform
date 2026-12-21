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
  updatedAt: string | null;
}

export type CafeQrSettingsInput = Omit<CafeQrSettings, 'updatedAt'>;
