export interface LoyaltySettings {
  enabled: boolean;
  /** False when the shop's plan does not include loyalty. */
  available: boolean;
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
