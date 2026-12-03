/**
 * Where sign-in should return to: the path and its query string. Pages that keep state in the URL
 * (the payment result page's `?orderId=`, a `?ref=` referral link) reopen as they were.
 */
export function loginReturnPath(location: { pathname: string; search: string }): string {
  return `${location.pathname}${location.search}`;
}
