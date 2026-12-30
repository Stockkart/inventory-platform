import { index, route, type RouteConfigEntry } from '@react-router/dev/routes';
import {
  composeDashboardRouteEntries,
  type RoutePackageRegistration,
} from '@inventory-platform/routing';
import { mobileScanRoutes, mobileUploadRoutes } from '@inventory-platform/product';
import { tableOrderRoutes } from '@inventory-platform/plugin-cafe/route-modules';

const CORE = '../../../core';
const USER_JOURNEY = `${CORE}/user/src/journey`;
const PLAN_MARKETING = `${CORE}/plan/src/marketing`;

type PublicRouteEntry = (
  | { kind: 'index'; file: string }
  | { kind: 'route'; path: string; file: string }
) & {
  /**
   * Served by the web app's server only (the route has a server `loader`). Left out of hosts that
   * build in single-page mode (the desktop app), where a server loader cannot run.
   */
  webOnly?: true;
};

const PUBLIC_ROUTE_MANIFEST: PublicRouteEntry[] = [
  { kind: 'index', file: `${PLAN_MARKETING}/landing.tsx` },
  { kind: 'route', path: 'favicon.ico', file: './routes/favicon.tsx', webOnly: true },
  {
    kind: 'route',
    path: '.well-known/appspecific/com.chrome.devtools.json',
    file: './routes/well-known-chrome-devtools.tsx',
    webOnly: true,
  },
  { kind: 'route', path: 'login', file: `${USER_JOURNEY}/auth/routes/login.tsx` },
  { kind: 'route', path: 'signup', file: `${USER_JOURNEY}/auth/routes/signup.tsx` },
  {
    kind: 'route',
    path: 'forgot-password',
    file: `${USER_JOURNEY}/auth/routes/forgot-password.tsx`,
  },
  {
    kind: 'route',
    path: 'reset-password',
    file: `${USER_JOURNEY}/auth/routes/reset-password.tsx`,
  },
  { kind: 'route', path: 'plans', file: `${PLAN_MARKETING}/plans.tsx` },
  // Legal, About and Contact pages: public, linked from the header, footer and sign-up; the legal ones are given to Razorpay.
  { kind: 'route', path: 'privacy', file: `${PLAN_MARKETING}/privacy.tsx` },
  { kind: 'route', path: 'terms', file: `${PLAN_MARKETING}/terms.tsx` },
  { kind: 'route', path: 'security', file: `${PLAN_MARKETING}/security.tsx` },
  { kind: 'route', path: 'refund-policy', file: `${PLAN_MARKETING}/refund-policy.tsx` },
  { kind: 'route', path: 'about', file: `${PLAN_MARKETING}/about.tsx` },
  // Desktop app downloads: the page reads the current version on the server and the platform
  // links redirect to GitHub Releases, so both need the web server (not in the desktop build).
  { kind: 'route', path: 'download', file: `${PLAN_MARKETING}/download.tsx`, webOnly: true },
  {
    kind: 'route',
    path: 'download/:platform',
    file: `${PLAN_MARKETING}/download-platform.tsx`,
    webOnly: true,
  },
  { kind: 'route', path: 'contact', file: `${PLAN_MARKETING}/contact.tsx` },
  // Stockkart Team app privacy policy: public, the URL given to Google Play.
  { kind: 'route', path: 'privacy/team-app', file: `${CORE}/hr/src/routes/team-app-privacy.tsx` },
  {
    kind: 'route',
    path: 'shop-selection',
    file: `${USER_JOURNEY}/onboarding/shop-selection.tsx`,
  },
  {
    kind: 'route',
    path: 'request-join-shop',
    file: `${USER_JOURNEY}/onboarding/request-join-shop.tsx`,
  },
  {
    kind: 'route',
    path: 'my-requests-invitations',
    file: `${USER_JOURNEY}/onboarding/my-requests-invitations.tsx`,
  },
  {
    kind: 'route',
    path: 'onboarding',
    file: `${USER_JOURNEY}/onboarding/onboarding.tsx`,
  },
];

const MOBILE_UPLOAD_REGISTRATION: RoutePackageRegistration = {
  root: `${CORE}/product/src`,
  modules: mobileUploadRoutes,
};

const MOBILE_SCAN_REGISTRATION: RoutePackageRegistration = {
  root: `${CORE}/product/src`,
  modules: mobileScanRoutes,
};

const TABLE_ORDER_REGISTRATION: RoutePackageRegistration = {
  root: '../../../plugins/cafe/src',
  modules: tableOrderRoutes,
};

export interface PublicRoutesOptions {
  /** Include the routes that need the web app's server (default true; the desktop app passes false). */
  webOnly?: boolean;
}

/** Pre-auth and utility routes for the inventory app shell. */
export function publicRoutes({ webOnly = true }: PublicRoutesOptions = {}): RouteConfigEntry[] {
  const utilityRoutes = PUBLIC_ROUTE_MANIFEST.filter((entry) => webOnly || !entry.webOnly).map(
    (entry) => {
      if (entry.kind === 'index') {
        return index(entry.file);
      }
      return route(entry.path, entry.file);
    },
  );

  const mobileUpload = composeDashboardRouteEntries([
    MOBILE_UPLOAD_REGISTRATION,
    MOBILE_SCAN_REGISTRATION,
    TABLE_ORDER_REGISTRATION,
  ]).map((entry) => route(entry.path, entry.file));

  return [...utilityRoutes, ...mobileUpload];
}

export { PUBLIC_ROUTE_MANIFEST };
