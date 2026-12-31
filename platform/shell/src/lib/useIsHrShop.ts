import {
  shopSchemaCacheKey,
  useAuthStore,
  usePlanStatusStore,
  useVerticalSchemaStore,
} from '@inventory-platform/session';
import { isHrShop } from './hrShop';

/**
 * Whether the active shop uses HR only, from its plan status, or from its schema when the plan
 * status could not be loaded. `DashboardRouteGuard` renders no page before one of them answered.
 */
export function useIsHrShop(): boolean {
  const shopId = useAuthStore((s) => s.user?.shopId);
  const planStatus = usePlanStatusStore((s) => (shopId ? s.byShopId[shopId] : undefined));
  const schemaVerticalId = useVerticalSchemaStore((s) =>
    shopId ? s.shopSchemaByKey[shopSchemaCacheKey(shopId, 'regular')]?.verticalId : undefined,
  );
  return isHrShop(planStatus ? planStatus.verticalId : schemaVerticalId);
}
