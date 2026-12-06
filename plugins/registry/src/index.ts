import type { RouteModule } from '@inventory-platform/routing';

export type {
  NavContribution,
  NavContributionItem,
  RouteModule,
  VerticalPlugin,
  VerticalPluginLoader,
  VerticalPluginSellSurface,
} from '@inventory-platform/routing';

export {
  registerVerticalPluginLoader,
  loadVerticalPlugin,
  getRegisteredVerticalIds,
} from './plugin-loaders';

export {
  CORE_NAV_CONTRIBUTIONS,
  COMPOSED_DASHBOARD_MENU_GROUPS,
  DASHBOARD_MENU_GROUPS,
  getDashboardMenuGroupsForRole,
  getDashboardNavRowsForRole,
  mergeNavContributions,
  shellOverviewNav,
  type DashboardMenuGroup,
  type DashboardMenuItem,
  type DashboardNavRow,
} from './composed-nav.js';

export async function loadVerticalPluginRoutes(
  plugin: import('@inventory-platform/routing').VerticalPlugin,
): Promise<RouteModule[]> {
  if (!plugin.loadRoutes) {
    return [];
  }
  const result = await plugin.loadRoutes();
  return Array.isArray(result.default) ? result.default : [result.default];
}

export { useVerticalPluginStore } from './useVerticalPluginStore';
/**
 * Plan entitlements for the dashboard layout's locked nav items, and the screen it shows in place
 * of a locked one. Re-exported here because the app may not import domain packages, and the
 * shell takes both as props.
 */
export { useShopEntitlementsQuery, PlanLockedScreen } from '@inventory-platform/plan';
export { useComposedHeaderNotifications } from './header-notifications';
export { registerComposedProfileTabs, BARCODE_LABELS_PROFILE_TAB_ID } from './profile-tabs';
export { loadSellSurfaceComponent, resolveSellPath } from './sell-surface';
export { composedDashboardRoutes, DASHBOARD_ROUTE_ENTRIES } from './composed-dashboard-routes.js';
export { publicRoutes, PUBLIC_ROUTE_MANIFEST, type PublicRoutesOptions } from './public-routes.js';
