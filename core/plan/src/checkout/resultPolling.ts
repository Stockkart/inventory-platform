/** How often the payment result page asks for the order while the API says it can still change. */
export const RESULT_POLL_MS = 3000;
/** After this the page stops asking and offers "Check again". */
export const RESULT_POLL_CAP_MS = 120000;

/**
 * Next refetch delay for the order result, or `false` to stop. `polling` comes from the API
 * (undefined before the first answer); the page never decides it from the order status.
 * `failedWithoutOrder`: the request failed before any order loaded (no such order, bad id, server
 * error); the page shows that and "Check again" instead of asking on a timer.
 */
export function resultPollInterval(
  polling: boolean | undefined,
  startedAt: number,
  now: number,
  failedWithoutOrder = false,
): number | false {
  if (failedWithoutOrder || polling === false) return false;
  if (now - startedAt >= RESULT_POLL_CAP_MS) return false;
  return RESULT_POLL_MS;
}
