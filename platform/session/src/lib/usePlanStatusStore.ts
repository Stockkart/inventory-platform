import { create } from 'zustand';
import { apiClient } from '@inventory-platform/api-client';
import type { ApiResponse } from '@inventory-platform/contracts';
import type { ShopPlanStatusResponse } from '@inventory-platform/contracts';

interface PlanStatusState {
  byShopId: Record<string, ShopPlanStatusResponse>;
  /**
   * Whether each shop's plan or trial has expired, from the last plan status or from a
   * plan-expired (402) answer to any other call, whichever came last. Read it with
   * `isShopPlanExpired`.
   */
  expiredByShopId: Record<string, boolean>;
  loading: boolean;
  error: string | null;
  /**
   * `reuseRecent` shares this shop's last request while it is on its way and for a moment after it
   * succeeded. Without it `force` always asks.
   */
  fetchPlanStatus: (options?: {
    force?: boolean;
    reuseRecent?: boolean;
  }) => Promise<ShopPlanStatusResponse | null>;
  /** The API refused a call for the active shop because its plan or trial has expired. */
  markPlanExpired: () => void;
  clear: () => void;
}

/** Covers the dashboard mounting twice on a reload; coming back to it later asks again. */
export const PLAN_STATUS_REUSE_MS = 3000;

/** The last request; `answeredAt` is null while it is on its way. A failed one is not kept. */
let recent: {
  shopId: string;
  promise: Promise<ShopPlanStatusResponse | null>;
  answeredAt: number | null;
} | null = null;

function resolveShopId(): string | null {
  return apiClient.getShopId();
}

/** True when the API has said this shop's plan or trial has expired. */
export function isShopPlanExpired(
  state: Pick<PlanStatusState, 'expiredByShopId'>,
  shopId: string | null | undefined,
): boolean {
  return shopId ? state.expiredByShopId[shopId] === true : false;
}

export const usePlanStatusStore = create<PlanStatusState>((set, get) => ({
  byShopId: {},
  expiredByShopId: {},
  loading: false,
  error: null,

  fetchPlanStatus: async (options) => {
    const shopId = resolveShopId();
    if (!shopId) {
      return null;
    }
    if (!options?.force && get().byShopId[shopId]) {
      return get().byShopId[shopId] ?? null;
    }
    if (
      options?.reuseRecent &&
      recent?.shopId === shopId &&
      (recent.answeredAt === null || Date.now() - recent.answeredAt < PLAN_STATUS_REUSE_MS)
    ) {
      return recent.promise;
    }
    const promise = (async () => {
      set({ loading: true, error: null });
      try {
        const response = await apiClient.get<ApiResponse<ShopPlanStatusResponse>>(
          '/plans/shop/status',
        );
        const status = response.data;
        // The API answers for the login's own active shop when it refuses the shop it was asked about.
        if (status.shopId && status.shopId !== shopId) {
          set({ loading: false });
          return null;
        }
        set((state) => ({
          byShopId: { ...state.byShopId, [shopId]: status },
          expiredByShopId: { ...state.expiredByShopId, [shopId]: status.planExpired },
          loading: false,
        }));
        return status;
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Failed to load plan status';
        set({ loading: false, error: message });
        return null;
      }
    })();
    const entry: NonNullable<typeof recent> = { shopId, promise, answeredAt: null };
    recent = entry;
    void promise.then((status) => {
      if (status) entry.answeredAt = Date.now();
      else if (recent === entry) recent = null;
    });
    return promise;
  },

  markPlanExpired: () => {
    const shopId = resolveShopId();
    if (!shopId || get().expiredByShopId[shopId]) {
      return;
    }
    set((state) => ({ expiredByShopId: { ...state.expiredByShopId, [shopId]: true } }));
  },

  clear: () => {
    recent = null;
    set({ byShopId: {}, expiredByShopId: {}, loading: false, error: null });
  },
}));
