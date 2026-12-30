/**
 * Routes the responsive harness visits. Built from the real route files:
 * each core package's src/routes.ts, plugins/cafe/src/routes.ts, plugins/registry/src/public-routes.ts.
 * Dashboard routes are mounted under /dashboard (apps/inventory/app/routes.tsx).
 * Left out on purpose: HR settings, redirect-only and server-only utility routes (favicon,
 * download/:platform, estimates/workspace redirect). Invoice and printer settings are modals, not
 * routes. Pricing and price-edit are included: only the pricing rule-set editors are non-goals, and
 * those live inside these pages, not on their own route.
 * /m/upload and /m/scan are top-level (public-routes.ts), not under /dashboard; they are phone-first pages.
 */
export interface ResponsiveRoute {
  path: string;
  name: string;
}

/**
 * Ids for `:param` routes, read from E2E_PARAM_<NAME> (e.g. E2E_PARAM_ENTRY_ID) so real ids are
 * never committed. Unset ids fall back to a placeholder, which makes that route render its
 * not-found state. See README.
 */
const paramId = (env: string, placeholder: string) =>
  process.env[`E2E_PARAM_${env}`] ?? placeholder;
export const PARAM_IDS = {
  entryId: paramId('ENTRY_ID', 'RECORDED_ENTRY_ID'),
  accountId: paramId('ACCOUNT_ID', 'RECORDED_ACCOUNT_ID'),
  partyRefId: paramId('PARTY_REF_ID', 'RECORDED_PARTY_ID'),
  employeeId: paramId('EMPLOYEE_ID', 'RECORDED_EMPLOYEE_ID'),
  runId: paramId('RUN_ID', 'RECORDED_RUN_ID'),
  pricingId: paramId('PRICING_ID', 'RECORDED_PRICING_ID'),
};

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
  '/m/scan',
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
  `${D}/cafe-orders`,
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
