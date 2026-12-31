import { isHrShop } from '@inventory-platform/contracts';
import { useAuthStore } from './useAuthStore';
import { usePlanStatusStore } from './usePlanStatusStore';
import { shopSchemaCacheKey, useVerticalSchemaStore } from './useVerticalSchemaStore';

/**
 * The active shop's business type, from its plan status, or from its schema when the plan status
 * could not be loaded. `undefined` = not known yet. `DashboardRouteGuard` renders no page before
 * then, except for a worker login, which is not held back.
 */
export function useShopVerticalId(): string | null | undefined {
  const shopId = useAuthStore((s) => s.user?.shopId);
  const planStatus = usePlanStatusStore((s) => (shopId ? s.byShopId[shopId] : undefined));
  const schemaVerticalId = useVerticalSchemaStore((s) =>
    shopId ? s.shopSchemaByKey[shopSchemaCacheKey(shopId, 'regular')]?.verticalId : undefined,
  );
  return planStatus ? planStatus.verticalId ?? null : schemaVerticalId;
}

/** Whether the active shop uses HR only; false while its type is not known. */
export function useIsHrShop(): boolean {
  return isHrShop(useShopVerticalId());
}
