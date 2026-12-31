import type {
  ShopUiCapabilities,
  ShopAccess,
  PlanEntitlementsView,
} from '@inventory-platform/access';
import type {
  VerticalPlugin,
  DashboardMenuGroup,
  DashboardMenuItem,
  NavIconName,
} from '@inventory-platform/routing';
import { resolveSellPath } from '@inventory-platform/routing';
import { isCustomerReturnEnabled, isVendorReturnEnabled } from '@inventory-platform/routing';
import { filterDashboardMenuGroupsByAccess } from './accessNav';
import { keepHrShopMenu } from './hrShop';
import { markPlanLockedMenuGroups } from './planEntitlementNav';

export { isCustomerReturnEnabled, isVendorReturnEnabled };

const SKU_ONLY_PRODUCT_PATHS = new Set([
  '/dashboard/scan-sell',
  '/dashboard/product-search',
  '/dashboard/pricing',
]);

/** A menu-based shop sells from its menu and has no use for estimates. */
const ESTIMATE_PATHS = new Set(['/dashboard/estimates', '/dashboard/entry-estimates']);

/** A menu-based shop's sidebar sections; whatever is in neither list is stock. */
const SALES_PATHS = new Set([
  '/dashboard/cafe-orders',
  '/dashboard/menu-sell',
  '/dashboard/history',
]);
const MENU_PATHS = new Set([
  '/dashboard/menu',
  '/dashboard/cafe-tables',
  '/dashboard/cafe-recipes',
  '/dashboard/cafe-throw-away',
  '/dashboard/cafe-count',
]);

const CUSTOMER_RETURN_PATH = '/dashboard/refund';
const VENDOR_RETURN_PATH = '/dashboard/vendor-return';

/** Icons for capability-driven nav when the vertical plugin is not loaded yet. */
const CAPABILITY_PATH_ICONS: Partial<Record<string, NavIconName>> = {
  '/dashboard/product-entry': 'package',
  '/dashboard/manual-stock': 'search',
  '/dashboard/menu': 'clipboard-list',
  '/dashboard/menu-sell': 'shopping-cart',
  '/dashboard/cafe-tables': 'barcode',
  '/dashboard/cafe-orders': 'receipt',
  '/dashboard/cafe-recipes': 'book-open',
  '/dashboard/cafe-throw-away': 'triangle-alert',
  '/dashboard/cafe-count': 'scale',
  '/dashboard/product-search': 'search',
  '/dashboard/scan-sell': 'smartphone',
  '/dashboard/estimates': 'receipt',
  '/dashboard/entry-estimates': 'clipboard-list',
  '/dashboard/stock-corrections': 'wrench',
  '/dashboard/pricing': 'circle-dollar-sign',
};

function iconForCapabilityPath(path: string): NavIconName {
  return CAPABILITY_PATH_ICONS[path] ?? 'circle';
}

function filterReturnsGroup(
  groups: DashboardMenuGroup[],
  capabilities: ShopUiCapabilities | null | undefined,
): DashboardMenuGroup[] {
  const customerReturn = isCustomerReturnEnabled(capabilities);
  const vendorReturn = isVendorReturnEnabled(capabilities);
  if (customerReturn && vendorReturn) {
    return groups;
  }

  return groups
    .map((group) => {
      if (group.id !== 'returns') {
        return group;
      }
      const items = group.items.filter((item) => {
        if (item.path === CUSTOMER_RETURN_PATH) return customerReturn;
        if (item.path === VENDOR_RETURN_PATH) return vendorReturn;
        return true;
      });
      return { ...group, items };
    })
    .filter((group) => group.id !== 'returns' || group.items.length > 0);
}

type NavCapablePlugin = Pick<VerticalPlugin, 'navContributions'>;

function pluginNavItemsForCapabilities(
  plugin: NavCapablePlugin,
  capabilities: ShopUiCapabilities,
): DashboardMenuItem[] {
  const enabledPaths = new Set(capabilities.navigation.map((n) => n.path));
  const apiLabels = new Map(capabilities.navigation.map((n) => [n.path, n.label] as const));

  const items: DashboardMenuItem[] = [];
  for (const contribution of plugin.navContributions ?? []) {
    for (const item of contribution.items) {
      if (enabledPaths.has(item.path)) {
        items.push({
          path: item.path,
          label: apiLabels.get(item.path) ?? item.label,
          icon: item.icon ?? iconForCapabilityPath(item.path),
        });
      }
    }
  }
  return items;
}

function capabilityNavItems(capabilities: ShopUiCapabilities): DashboardMenuItem[] {
  return capabilities.navigation.map((n) => ({
    path: n.path,
    label: n.label,
    icon: iconForCapabilityPath(n.path),
  }));
}

function mergeMenuListProductNav(
  base: DashboardMenuGroup[],
  capItems: DashboardMenuItem[],
): DashboardMenuGroup[] {
  const capPaths = new Set(capItems.map((i) => i.path));

  return base.flatMap((group) => {
    if (group.id !== 'products') {
      return [group];
    }
    const kept = group.items.filter(
      (item) =>
        !SKU_ONLY_PRODUCT_PATHS.has(item.path) &&
        !ESTIMATE_PATHS.has(item.path) &&
        !capPaths.has(item.path),
    );
    const items = [...capItems, ...kept];
    // Sales keeps the `products` id, so it is the section that starts open.
    return [
      { ...group, label: 'Sales', items: items.filter((item) => SALES_PATHS.has(item.path)) },
      {
        id: 'cafe-menu',
        label: 'Menu',
        icon: 'coffee' as const,
        items: items.filter((item) => MENU_PATHS.has(item.path)),
      },
      {
        id: 'stock',
        label: 'Stock',
        icon: 'package' as const,
        items: items.filter((item) => !SALES_PATHS.has(item.path) && !MENU_PATHS.has(item.path)),
      },
    ].filter((section) => section.items.length > 0);
  });
}

export { resolveSellPath };

/**
 * Vertical capability and shop access must allow an item. Plan entitlements never remove one:
 * items the plan lacks are kept and marked `planLocked`. An HR-only shop keeps its few pages only.
 */
export function getDashboardMenuGroupsWithCapabilities(
  baseMenuGroups: DashboardMenuGroup[],
  role: string | undefined,
  capabilities: ShopUiCapabilities | null | undefined,
  access?: ShopAccess | null,
  plugin?: NavCapablePlugin | null,
  entitlements?: PlanEntitlementsView | null,
  hrShop = false,
): DashboardMenuGroup[] {
  let groups = baseMenuGroups;
  if (capabilities?.sellSurface === 'MENU_LIST') {
    const capItems = plugin?.navContributions?.length
      ? pluginNavItemsForCapabilities(plugin, capabilities)
      : capabilityNavItems(capabilities);
    groups = mergeMenuListProductNav(baseMenuGroups, capItems);
  }

  const allowed = filterDashboardMenuGroupsByAccess(
    filterReturnsGroup(groups, capabilities),
    access,
    role,
  );
  return markPlanLockedMenuGroups(hrShop ? keepHrShopMenu(allowed) : allowed, entitlements);
}
