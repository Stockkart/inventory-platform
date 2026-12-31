/** Dashboard routes reachable while the shop plan or trial is expired. */
export const PLAN_EXPIRY_ALLOWED_PATHS = [
  '/dashboard/plan-status',
  '/dashboard/plan-payment',
  '/dashboard/referrals',
  '/dashboard/shops',
] as const;

/** `?addOn=` value for "the extra staff of my plan"; real add-on codes are upper case. */
export const EXTRA_STAFF_ADD_ON = 'extra-staff';

/** Opens the extra-staff purchase; the payment page finds the current plan's own add-on. */
export const EXTRA_STAFF_PAYMENT_PATH = `/dashboard/plan-payment?addOn=${EXTRA_STAFF_ADD_ON}`;

export function isPlanExpiryAllowedPath(pathname: string): boolean {
  return PLAN_EXPIRY_ALLOWED_PATHS.some(
    (allowed) => pathname === allowed || pathname.startsWith(`${allowed}/`),
  );
}
