import type { VerifyPlanPaymentRequest } from '@inventory-platform/plan/types';
import { orderStage, type OrderState } from './orderState';
import { isFinalVerifyRejection, savePendingVerify } from './pendingVerify';
import { paymentResultPath } from './topUp';

/**
 * True when the payment page should hand an order to the result page: it is paid, or paid and being
 * applied. Open orders stay to be paid; closed ones stay with an error for a new attempt.
 */
export function leavesForResult(state: OrderState): boolean {
  const stage = orderStage(state);
  return stage === 'done' || stage === 'confirming';
}

/**
 * After Razorpay took a payment: verify it, then the result page. Whatever verify answers, the
 * shop goes there; the result page reads the order. When verify did not get a final answer
 * (network, 5xx, 401, 403) the payload is saved so the result page can offer "Confirm payment";
 * a 400/404 will never succeed, so nothing is saved.
 */
export async function verifyThenResultPath(
  request: VerifyPlanPaymentRequest,
  verify: (request: VerifyPlanPaymentRequest) => Promise<unknown>,
): Promise<string> {
  try {
    await verify(request);
  } catch (err) {
    if (!isFinalVerifyRejection(err)) savePendingVerify(request);
  }
  return paymentResultPath(request.orderId);
}
