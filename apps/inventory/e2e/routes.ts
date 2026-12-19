/**
 * Routes the responsive harness visits. Built from the real route files:
 * each core package's src/routes.ts, plugins/cafe/src/routes.ts, plugins/registry/src/public-routes.ts.
 * Dashboard routes are mounted under /dashboard (apps/inventory/app/routes.tsx).
 * Left out on purpose: HR settings, redirect-only and server-only utility routes (favicon,
 * download/:platform, estimates/workspace redirect). Invoice and printer settings are modals, not
 * routes. Pricing and price-edit are included: only the pricing rule-set editors are non-goals, and
 * those live inside these pages, not on their own route.
 * /m/upload is top-level (public-routes.ts), not under /dashboard; it is a phone-first page.
 */
export interface ResponsiveRoute {
  path: string;
  name: string;
}

/** Fixed ids for `:param` routes. Set them to ids present in the recorded HAR (see README). */
export const PARAM_IDS = {
  entryId: 'RECORDED_ENTRY_ID',
  accountId: 'RECORDED_ACCOUNT_ID',
  partyRefId: 'RECORDED_PARTY_ID',
  employeeId: 'RECORDED_EMPLOYEE_ID',
  runId: 'RECORDED_RUN_ID',
  pricingId: 'RECORDED_PRICING_ID',
} as const;

const D = '/dashboard';

const PUBLIC_PATHS = [
  '/',
  '/login',
  '/signup',
  '/forgot-password',
  '/reset-password',
  '/plans',
  '/privacy',
  '/terms',
  '/security',
  '/refund-policy',
  '/about',
  '/download',
  '/contact',
  '/privacy/team-app',
  '/shop-selection',
  '/request-join-shop',
  '/my-requests-invitations',
  '/onboarding',
  '/m/upload',
];

const DASHBOARD_PATHS = [
  // shell + user
  D,
  `${D}/shops`,
  `${D}/profile`,
  `${D}/customers`,
  `${D}/vendors`,
  `${D}/invitations`,
  `${D}/my-invitations`,
  `${D}/shop-users`,
  `${D}/access-control`,
  `${D}/join-requests`,
  `${D}/whatsapp-marketing`,
  // product
  `${D}/product-entry`,
  `${D}/import`,
  `${D}/product-search`,
  `${D}/barcodes`,
  `${D}/stock-corrections`,
  `${D}/restock`,
  `${D}/vendor-invoices`,
  `${D}/scan-sell`,
  `${D}/estimates`,
  `${D}/entry-estimates`,
  `${D}/checkout`,
  `${D}/history`,
  `${D}/refund`,
  `${D}/vendor-return`,
  // cafe
  `${D}/menu-sell`,
  `${D}/menu`,
  `${D}/manual-stock`,
  // plan
  `${D}/plan-payment`,
  `${D}/plan-payment/result`,
  `${D}/plan-status`,
  `${D}/referrals`,
  // pricing
  `${D}/pricing`,
  `${D}/price-edit/${PARAM_IDS.pricingId}`,
  // analytics, reminders, taxes, credit
  `${D}/analytics`,
  `${D}/reminders`,
  `${D}/inventory-alert`,
  `${D}/taxes`,
  `${D}/credit`,
  // accounting
  `${D}/accounting`,
  `${D}/accounting/journal`,
  `${D}/accounting/journal/new`,
  `${D}/accounting/journal/${PARAM_IDS.entryId}`,
  `${D}/accounting/ledger`,
  `${D}/accounting/ledger/${PARAM_IDS.accountId}`,
  `${D}/accounting/vendors`,
  `${D}/accounting/vendors/${PARAM_IDS.partyRefId}`,
  `${D}/accounting/customers`,
  `${D}/accounting/customers/${PARAM_IDS.partyRefId}`,
  `${D}/accounting/trial-balance`,
  `${D}/accounting/chart-of-accounts`,
  `${D}/accounting/opening-balances`,
  `${D}/accounting/reports/profit-and-loss`,
  `${D}/accounting/reports/balance-sheet`,
  // mis
  `${D}/mis/vendor-money`,
  `${D}/mis/customer-money`,
  `${D}/mis/sales`,
  `${D}/mis/stock`,
  // hr (settings excluded)
  `${D}/hr/employees`,
  `${D}/hr/employees/${PARAM_IDS.employeeId}`,
  `${D}/hr/attendance`,
  `${D}/hr/attendance/requests`,
  `${D}/hr/attendance/month`,
  `${D}/hr/notices`,
  `${D}/hr/leave`,
  `${D}/hr/payroll`,
  `${D}/hr/payroll/${PARAM_IDS.runId}`,
  `${D}/hr/advances`,
  `${D}/hr/me`,
  `${D}/hr/attendance-app-privacy`,
];

const toName = (path: string) =>
  path === '/' ? 'landing' : path.replace(/^\//, '').replace(/[^A-Za-z0-9]+/g, '-');

export const RESPONSIVE_ROUTES: ResponsiveRoute[] = [...PUBLIC_PATHS, ...DASHBOARD_PATHS].map(
  (path) => ({ path, name: toName(path) }),
);

/**
 * Route name -> project names where horizontal overflow is a known, unfixed bug. The spec marks
 * those tests `test.fail()`. Remove entries as the fixing tasks land. Fill it after the first run.
 */
export const KNOWN_OVERFLOW: Record<string, ('phone' | 'tablet' | 'laptop-1024')[]> = {};
