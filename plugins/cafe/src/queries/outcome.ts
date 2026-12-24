import type { AttemptOutcome } from '../lib/idempotencyAttempt';

/** Classifies a failure so the caller knows whether to keep the idempotency key. */
export function outcomeOf(error: unknown): AttemptOutcome {
  // `ApiError` from the api client carries `status`; a raw axios error carries `response.status`.
  const e = error as { status?: number; response?: { status?: number } } | null;
  const status = e?.status ?? e?.response?.status;
  if (typeof status !== 'number' || status <= 0) return 'NETWORK_ERROR';
  if (status >= 500) return 'SERVER_ERROR';
  return 'REJECTED';
}
