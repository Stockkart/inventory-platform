/**
 * What the cashier typed in "Customer paid": nothing (exact cash), an amount, or something that is
 * not an amount. Only reads the text; the refund is the API's.
 */
export type CashReceivedInput =
  | { kind: 'empty' }
  | { kind: 'amount'; amount: number }
  | { kind: 'invalid' };

/** Shown beside the box and in the pop-up when the sale is blocked. */
export const CASH_RECEIVED_INVALID = 'Enter the amount as a number, like 1500';

export function parseCashReceived(raw: string): CashReceivedInput {
  const trimmed = raw.replace(/,/g, '').trim();
  if (trimmed === '') return { kind: 'empty' };
  const n = Number(trimmed);
  return Number.isFinite(n) && n > 0 ? { kind: 'amount', amount: n } : { kind: 'invalid' };
}
