import { isApiError } from '@inventory-platform/api-client';
import type { VerifyPlanPaymentRequest } from '@inventory-platform/plan/types';

const KEY_PREFIX = 'stockkart.plan.pendingVerify.';

/**
 * A Razorpay payment whose verification did not reach the API, kept per order for this tab so the
 * result page can offer "Confirm payment" even after a reload (a UPI app switch). Only the
 * verification is retried; Razorpay is never opened again for it.
 */
function storage(): Storage | null {
  try {
    return typeof sessionStorage === 'undefined' ? null : sessionStorage;
  } catch {
    // Browsers that block site data throw on access.
    return null;
  }
}

export function savePendingVerify(request: VerifyPlanPaymentRequest): void {
  try {
    storage()?.setItem(KEY_PREFIX + request.orderId, JSON.stringify(request));
  } catch {
    // Full or blocked storage: the webhook still settles the order.
  }
}

export function readPendingVerify(orderId: string): VerifyPlanPaymentRequest | null {
  try {
    const raw = storage()?.getItem(KEY_PREFIX + orderId);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<VerifyPlanPaymentRequest>;
    if (
      parsed.orderId !== orderId ||
      typeof parsed.razorpayPaymentId !== 'string' ||
      typeof parsed.razorpayOrderId !== 'string' ||
      typeof parsed.razorpaySignature !== 'string'
    ) {
      return null;
    }
    return parsed as VerifyPlanPaymentRequest;
  } catch {
    return null;
  }
}

export function clearPendingVerify(orderId: string): void {
  try {
    storage()?.removeItem(KEY_PREFIX + orderId);
  } catch {
    // Nothing to clear.
  }
}

/**
 * True when verify answered in a way a retry can never change: 400 (bad signature, order mismatch)
 * or 404 (no such order). Network errors, 5xx, 401 (session lost during a UPI app switch) and 403
 * are worth retrying, so the saved payload is kept for them.
 */
export function isFinalVerifyRejection(error: unknown): boolean {
  return isApiError(error) && (error.status === 400 || error.status === 404);
}
