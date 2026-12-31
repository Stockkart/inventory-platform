import type { ShopAccess } from '@inventory-platform/access';
import type { DashboardMenuGroup } from '@inventory-platform/routing';
import { canAccessDashboardPath } from './accessNav';

// Lives in contracts because core/user and core/plan need it too, and core/user cannot import
// the shell (the shell imports it).
export { isHrShop } from '@inventory-platform/contracts';

/**
 * All an HR-only shop can open, each with its sub-paths. An allow-list, so a new module stays
 * hidden from these shops until it is added here.
 */
const HR_SHOP_PATHS = [
  '/dashboard/hr',
  '/dashboard/invitations',
  '/dashboard/my-invitations',
  '/dashboard/join-requests',
  '/dashboard/shop-users',
  '/dashboard/access-control',
  '/dashboard/shops',
  '/dashboard/profile',
  '/dashboard/plan-payment',
  '/dashboard/plan-status',
  '/dashboard/referrals',
];

/** Where an HR-only shop starts: the first of these the login may open. */
const HR_SHOP_HOMES = [
  '/dashboard/hr/attendance',
  '/dashboard/hr/employees',
  '/dashboard/hr/attendance/requests',
  '/dashboard/hr/leave',
  '/dashboard/hr/notices',
  '/dashboard/hr/payroll',
  '/dashboard/hr/advances',
  '/dashboard/hr/me',
  '/dashboard/hr/settings',
];

export function isHrShopPath(path: string): boolean {
  return HR_SHOP_PATHS.some((allowed) => path === allowed || path.startsWith(`${allowed}/`));
}

/** The menu of an HR-only shop: only removes items, so access and plan rules still apply. */
export function keepHrShopMenu(groups: DashboardMenuGroup[]): DashboardMenuGroup[] {
  return groups
    .map((group) => ({ ...group, items: group.items.filter((item) => isHrShopPath(item.path)) }))
    .filter((group) => group.items.length > 0);
}

/** Always a page the login may open, so a redirect here cannot loop. */
export function hrShopHome(access: ShopAccess | null | undefined): string {
  return HR_SHOP_HOMES.find((path) => canAccessDashboardPath(path, access)) ?? '/dashboard/profile';
}
