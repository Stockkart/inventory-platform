import type { PlanEntitlementsView } from '@inventory-platform/access';
import { isPlanFeatureEnabled } from '@inventory-platform/access';
import type { DashboardMenuGroup } from '@inventory-platform/routing';

/**
 * Plan feature a dashboard path needs, from the nav items' `requiresFeature`: an item gates its
 * own path and everything under it. Null when no item gates the path.
 */
export function planFeatureForPath(groups: DashboardMenuGroup[], path: string): string | null {
  for (const group of groups) {
    for (const item of group.items) {
      if (!item.requiresFeature) continue;
      if (path === item.path || path.startsWith(`${item.path}/`)) {
        return item.requiresFeature;
      }
    }
  }
  return null;
}

/** The plan feature that locks `path` for this shop, or null when the path is open to it. */
export function lockedPlanFeatureForPath(
  groups: DashboardMenuGroup[],
  path: string,
  entitlements: PlanEntitlementsView | null | undefined,
): string | null {
  const feature = planFeatureForPath(groups, path);
  return feature != null && !isPlanFeatureEnabled(entitlements, feature) ? feature : null;
}

/**
 * Marks nav items whose plan feature is off with `planLocked`. Nothing is hidden: a locked item
 * stays in the menu with a crown and opens the upgrade screen.
 */
export function markPlanLockedMenuGroups(
  groups: DashboardMenuGroup[],
  entitlements: PlanEntitlementsView | null | undefined,
): DashboardMenuGroup[] {
  return groups.map((group) => ({
    ...group,
    items: group.items.map((item) =>
      item.requiresFeature && !isPlanFeatureEnabled(entitlements, item.requiresFeature)
        ? { ...item, planLocked: true }
        : item,
    ),
  }));
}
