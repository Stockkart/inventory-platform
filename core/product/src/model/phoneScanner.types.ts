/** What the computer shows to pair a phone (spec phone-scanner). Dates are ISO strings. */
export interface PhoneScannerPairing {
  sessionId: string;
  /** The QR link; the pairing secret is after `#`, so it never reaches a server log. */
  pairUrl: string;
  /** Six digits, for when the QR does not scan. */
  pairCode: string;
  pairExpiresAt: string;
  expiresAt: string;
}

export interface PhoneScan {
  seq: number;
  barcode: string;
  /** The shop's product with this barcode when it was scanned; null = not found. */
  productName: string | null;
  at: string;
}

/** The computer's view of its session, with the scans after the number it asked for. */
export interface PhoneScannerScans {
  sessionId: string;
  active: boolean;
  phoneConnected: boolean;
  phoneConnectedAt: string | null;
  expiresAt: string;
  /** When the open QR / code stops working; null when none is open. */
  pairExpiresAt: string | null;
  lastSeq: number;
  scans: PhoneScan[];
}

/** The phone's token for the session, returned once. */
export interface PhoneScannerClaim {
  deviceToken: string;
  shopName: string | null;
  expiresAt: string;
}

export interface PhoneScanResult {
  seq: number;
  barcode: string;
  productName: string | null;
  /** False when Scan & Sell has not been open on the computer for a while. */
  computerOnline: boolean;
}

export interface PhoneScannerStatus {
  shopName: string | null;
  expiresAt: string;
  computerOnline: boolean;
}
