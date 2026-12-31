import type { PlanResponse, QuoteItem, QuoteRequest } from '@inventory-platform/contracts';

export type {
  PlanFeature,
  PlanResponse,
  UsageResponse,
  ShopPlanStatusResponse,
  PlanAction,
  PlanOptionResponse,
  QuoteAddOnLine,
  QuoteRequest,
  QuoteItemType,
  QuoteItemSource,
  QuoteItem,
  QuoteResponse,
  CampaignState,
  CampaignTheme,
  CampaignResponse,
  EntitlementSource,
  EntitlementEnforcement,
  ShopEntitlementsResponse,
  EntitlementErrorCode,
  EntitlementErrorDetails,
  AddOnBillingType,
  AddOnGrantType,
  AddOnResponse,
  VoucherRejection,
  VoucherType,
  VoucherTarget,
  VoucherCheckResponse,
  VoucherRejectedDetails,
  StaffNotCoveredDetails,
} from '@inventory-platform/contracts';

export interface PaymentConfigResponse {
  provider: string;
  publicKey: string | null;
}

/** Order phase from the API, grouping its statuses for the screen. */
export type OrderPhase = 'AWAITING_PAYMENT' | 'PROCESSING' | 'FULFILLED' | 'FAILED' | 'ENDED';

export interface PlanCheckoutResponse {
  orderId: string;
  status?: string;
  /** Absent on older APIs; then `status` decides (checkout/orderState.ts). */
  phase?: OrderPhase;
  provider: string;
  /** Amount charged, after discounts and wallet credit. */
  amount: number;
  currency: string;
  planName: string;
  /** True when the order buys add-ons only, on top of the shop's current paid plan. */
  addOnOnly?: boolean;
  /** Add-on-only orders: when the annual add-ons end (ISO instant). Absent on older APIs. */
  termEndsAt?: string | null;
  items?: QuoteItem[];
  subtotal?: number;
  discountTotal?: number;
  walletCredit?: number;
  /** Upgrade mid-term: unused value of the current plan taken off `amount`. */
  upgradeCredit?: number | null;
  upgradeFromPlanName?: string | null;
  upgradeDaysLeft?: number | null;
  /** Pay before this or the order expires. */
  expiresAt?: string;
  razorpay?: {
    keyId: string;
    orderId: string;
  };
}

/** Same cart as the quote. `planId` is only for legacy plans without a catalogue code. */
export interface CreatePlanCheckoutRequest extends Partial<QuoteRequest> {
  planId?: string;
  /** The shop ticked "All payments are final and non-refundable"; the API refuses checkout without it. */
  acceptedTerms?: boolean;
}

export interface CreatePlanCheckoutInput {
  request: CreatePlanCheckoutRequest;
  /** Same key for every retry of one cart, so a retry replays the order instead of opening another. */
  idempotencyKey: string;
}

export interface VerifyPlanPaymentRequest {
  orderId: string;
  razorpayPaymentId: string;
  razorpayOrderId: string;
  razorpaySignature: string;
}

/** POST /plans/orders/{orderId}/cancel */
export interface PlanOrderStatusResponse {
  orderId: string;
  status: string;
  phase?: OrderPhase;
}

/** What the payment result page shows; decided by the API, never from `status`. */
export type OrderResult = 'SUCCESS' | 'PENDING' | 'PROCESSING' | 'FAILED' | 'EXPIRED' | 'REFUNDED';

/** GET /plans/orders/{orderId}: one of the shop's orders as the payment result page shows it. */
export interface PlanOrderResultResponse {
  orderId: string;
  /** Raw status, for support only. */
  status: string;
  phase?: OrderPhase;
  result: OrderResult;
  /** Fixed text for the result. */
  message: string;
  /** True while the order can still change on its own. */
  polling: boolean;
  /** `razorpay` or `wallet`. */
  provider: string | null;
  /** Razorpay payment id (pay_...); null when the wallet paid in full or nothing was paid. */
  transactionId: string | null;
  paymentMethod: string | null;
  createdAt: string | null;
  paidAt: string | null;
  planName: string | null;
  addOnOnly: boolean;
  durationMonths: number | null;
  items: PurchaseLine[] | null;
  subtotal: number | null;
  discountTotal: number | null;
  walletCredit: number | null;
  upgradeCredit: number | null;
  upgradeFromPlanName: string | null;
  amount: number | null;
  currency: string | null;
  /** End of the granted term (ISO instant); null until granted. */
  validTill: string | null;
  /** Plan to buy again from a failed or expired plan order; null otherwise. */
  retryPlanId: string | null;
  refundedAmount: number | null;
  refundedAt: string | null;
  /** GST inside `amount`; null unless the API shows the split. */
  taxableAmount: number | null;
  gstAmount: number | null;
  gstRatePercent: number | null;
  /** `SKR/2026-27/000123`; null until the payment went through and was numbered. */
  receiptNumber: string | null;
  /** True once the payment went through: the receipt PDF can be downloaded. */
  receiptAvailable: boolean;
}

export interface VerifyPlanPaymentResponse {
  success: boolean;
  orderId: string;
  /** Order status after verification (see checkout/orderState.ts). Absent on older APIs. */
  status?: string;
  phase?: OrderPhase;
  plan: PlanResponse | null;
}

export interface PlanTransactionResponse {
  id: string;
  shopId: string;
  planId: string;
  planName: string;
  /** Paid through Razorpay (0 when the wallet paid it all); null for ASSIGNED rows. */
  amount: number | null;
  /** Null on add-on-only orders, which have no term. */
  durationMonths: number | null;
  /** Null on order-only rows whose order recorded no method. */
  paymentMethod: string | null;
  provider?: string | null;
  providerPaymentId?: string | null;
  /** Purchase date shown; paidAt (else createdAt) for order-only rows. */
  createdAt: string | null;
  /** Null unless the payment was refunded. */
  refundedAt: string | null;
  planCode: string | null;
  kind: PurchaseKind;
  /** Order status; null for rows that have no order. */
  status: string | null;
  /** Null for ASSIGNED and legacy rows that kept no line snapshot. */
  items: PurchaseLine[] | null;
  subtotal: number | null;
  discountTotal: number | null;
  walletCredit: number | null;
  /** Full price before wallet credit (walletAmount + gatewayAmount); null where amount is. Older APIs omit it. */
  totalAmount?: number | null;
  /** Part paid from the shop wallet; 0 when none. */
  walletAmount?: number | null;
  /** Part paid through Razorpay; same as amount. */
  gatewayAmount?: number | null;
  termStartsAt: string | null;
  termEndsAt: string | null;
  /** True when the term was derived from createdAt and the duration, not granted. */
  termEstimated: boolean;
  paymentOrderId: string | null;
  /** True when this row is backed by the shop's own paid order: its receipt can be downloaded. Older APIs omit it. */
  receiptAvailable?: boolean;
  /** Receipt number of that order; null while it has none. */
  receiptNumber?: string | null;
  /** Money returned to the original payment method; null when nothing was. */
  refundedToPaymentMethod: number | null;
  /** Wallet credit given back on a full refund; null otherwise. */
  walletCreditReturned: number | null;
  /** Time the list is sorted by, newest first. */
  sortAt: string | null;
}

/** PLAN, ADD_ON_ONLY or ASSIGNED (set by an admin or the assign endpoint; no verified charge). */
export type PurchaseKind = 'PLAN' | 'ADD_ON_ONLY' | 'ASSIGNED';

/** One priced line of a past purchase, as the shop was charged. */
export interface PurchaseLine {
  type: string;
  code: string;
  name: string;
  quantity: number;
  /** Paid years an extra-staff line covers. Null or absent = 1. */
  years?: number | null;
  unitPrice: number | null;
  discount: number | null;
  voucherCode: string | null;
  walletCredit: number | null;
  lineTotal: number | null;
}

export type WalletEntrySource =
  | 'REFERRAL_REWARD'
  | 'ORDER_RESERVATION'
  | 'RESERVATION_RELEASE'
  | 'ORDER_REDEMPTION'
  | 'MANUAL_ADJUSTMENT'
  | 'CLAWBACK'
  | 'ORDER_REFUND';

export interface WalletEntryResponse {
  source: WalletEntrySource;
  sourceId: string;
  amount: number;
  availableDelta: number;
  reservedDelta: number;
  availableAfter: number;
  reservedAfter: number;
  outstandingAfter: number;
  note?: string | null;
  createdAt: string;
}

/** GET /plans/shop/wallet */
export interface WalletResponse {
  /** Spendable at checkout now. */
  availableBalance: number;
  /** Held by checkouts that have not been paid yet. */
  reservedBalance: number;
  /** Owed back after a refunded referral; settled from future credit first. */
  outstandingClawback: number;
  /** Most recent first. */
  entries: WalletEntryResponse[];
}

export type ReferralAttributionStatus =
  | 'RESOLVED'
  | 'PENDING_REVIEW'
  | 'SELF_REFERRAL'
  | 'DUPLICATE'
  | 'REJECTED';

/** GET /referrals/me */
export interface ReferralSummaryResponse {
  referralCode: string | null;
  resolvedReferrals: number;
  pendingReviewReferrals: number;
  /** How this shop's own attribution stands; null when nobody referred it. */
  referredByStatus: ReferralAttributionStatus | null;
}

export type ReferralRewardStatus =
  | 'PENDING'
  | 'APPROVED'
  | 'CREDITING'
  | 'CREDITED'
  | 'VOID'
  | 'CLAWED_BACK';

export interface ReferralRewardResponse {
  id: string;
  refereeShopName: string | null;
  planCode: string | null;
  basePlanAmount: number;
  rewardPercent: number;
  rewardAmount: number;
  status: ReferralRewardStatus;
  /** Reaches the wallet after this, unless the purchase is refunded first. */
  holdUntil: string | null;
  creditedAt: string | null;
  createdAt: string;
}

/** GET /referrals/rewards */
export interface ReferralRewardsResponse {
  pendingAmount: number;
  creditedAmount: number;
  rewards: ReferralRewardResponse[];
}
