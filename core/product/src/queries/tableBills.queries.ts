import { useCallback } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { isPlanFeatureEnabled } from '@inventory-platform/access';
import { planKeys, plansApi } from '@inventory-platform/plan';
import { useAuthStore, useShopCapabilitiesStore } from '@inventory-platform/session';
import { cartApi } from '../api/cart.api';
import type { QuotationSummary } from '../model/types';

/**
 * How normal Sell reads open bills. A cafe with Dine In keeps its table bills there, so they are
 * left out here; any other shop, or a cafe whose plan lacks the feature, still gets every bill.
 */
export function useNormalSellBills() {
  const queryClient = useQueryClient();
  const shopId = useAuthStore((s) => s.user?.shopId ?? '');
  const fetchCapabilities = useShopCapabilitiesStore((s) => s.fetchCapabilities);

  const excludeTableBills = useCallback(async (): Promise<boolean> => {
    const capabilities = await fetchCapabilities();
    if (capabilities?.sellSurface !== 'MENU_LIST') return false;
    // The entry the dashboard menu reads; unknown entitlements allow the feature there too.
    const entitlements = await queryClient
      .ensureQueryData({
        queryKey: planKeys.shopEntitlements(shopId),
        queryFn: () => plansApi.getShopEntitlements(),
      })
      .catch(() => null);
    return isPlanFeatureEnabled(entitlements, 'CAFE_QR_ORDERING');
  }, [fetchCapabilities, queryClient, shopId]);

  const listOpenBills = useCallback(async (): Promise<QuotationSummary[]> => {
    const { quotations } = await cartApi.listQuotations();
    if (!quotations.some((q) => q.tableBill) || !(await excludeTableBills())) return quotations;
    return quotations.filter((q) => !q.tableBill);
  }, [excludeTableBills]);

  return { excludeTableBills, listOpenBills };
}
