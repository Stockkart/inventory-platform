export interface LoyaltySettings {
  enabled: boolean;
  /** False when the shop's plan does not include loyalty. */
  available: boolean;
  earnPoints?: number | null;
  earnPerAmount?: number | null;
  earnMinimumBill?: number | null;
  pointsExpiryDays?: number | null;
  maxEarningBillsPerDay?: number | null;
}

/** A rule left out stays as it was. */
export interface LoyaltySettingsUpdate {
  enabled: boolean;
  earnPoints?: number;
  earnPerAmount?: number;
  earnMinimumBill?: number;
  pointsExpiryDays?: number;
  maxEarningBillsPerDay?: number;
}

/** The answer to matching a member on an open bill. */
export interface LoyaltyBill {
  status: 'MATCHED' | 'EMAIL_MISMATCH' | 'NOT_MEMBER' | 'OFF';
  balance?: number | null;
}

export interface LoyaltyMember {
  enabled: boolean;
  member: boolean;
  name?: string;
  emailMatches?: boolean;
}

export interface LoyaltyJoinCodeRequest {
  name: string;
  phone: string;
  email: string;
}

export interface LoyaltyJoinCode {
  expiresInSeconds: number;
  resendAfterSeconds: number;
}
