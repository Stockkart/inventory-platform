import { afterEach, describe, expect, it, vi } from 'vitest';
import { apiClient } from '@inventory-platform/api-client';
import type { ShopPlanStatusResponse } from '@inventory-platform/contracts';
import { isShopPlanExpired, usePlanStatusStore } from './usePlanStatusStore';

const SHOP = 'shop-1';

function status(planExpired: boolean): ShopPlanStatusResponse {
  return { shopId: SHOP, planExpired } as ShopPlanStatusResponse;
}

describe('usePlanStatusStore plan expiry', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    usePlanStatusStore.getState().clear();
  });

  it('records a plan-expired answer for the active shop before any plan status loads', () => {
    vi.spyOn(apiClient, 'getShopId').mockReturnValue(SHOP);
    usePlanStatusStore.getState().markPlanExpired();
    const state = usePlanStatusStore.getState();
    expect(isShopPlanExpired(state, SHOP)).toBe(true);
    expect(isShopPlanExpired(state, 'other-shop')).toBe(false);
    expect(isShopPlanExpired(state, null)).toBe(false);
  });

  it('ignores a plan-expired answer when no shop is active', () => {
    vi.spyOn(apiClient, 'getShopId').mockReturnValue(null);
    usePlanStatusStore.getState().markPlanExpired();
    expect(usePlanStatusStore.getState().expiredByShopId).toEqual({});
  });

  it('takes the latest plan status, so a renewed plan clears the expiry', async () => {
    vi.spyOn(apiClient, 'getShopId').mockReturnValue(SHOP);
    usePlanStatusStore.getState().markPlanExpired();
    vi.spyOn(apiClient, 'get').mockResolvedValue({ success: true, data: status(false) });
    await usePlanStatusStore.getState().fetchPlanStatus({ force: true });
    expect(isShopPlanExpired(usePlanStatusStore.getState(), SHOP)).toBe(false);
  });

  it('marks the shop expired when the plan status says so', async () => {
    vi.spyOn(apiClient, 'getShopId').mockReturnValue(SHOP);
    vi.spyOn(apiClient, 'get').mockResolvedValue({ success: true, data: status(true) });
    await usePlanStatusStore.getState().fetchPlanStatus({ force: true });
    expect(isShopPlanExpired(usePlanStatusStore.getState(), SHOP)).toBe(true);
  });

  it("does not record another shop's status under the shop that was asked about", async () => {
    vi.spyOn(apiClient, 'getShopId').mockReturnValue('shop-2');
    vi.spyOn(apiClient, 'get').mockResolvedValue({ success: true, data: status(true) });
    expect(await usePlanStatusStore.getState().fetchPlanStatus({ force: true })).toBeNull();
    expect(usePlanStatusStore.getState().byShopId).toEqual({});
    expect(usePlanStatusStore.getState().loading).toBe(false);
  });

  it('asks once when a caller joins the request already on its way', async () => {
    vi.spyOn(apiClient, 'getShopId').mockReturnValue(SHOP);
    const get = vi
      .spyOn(apiClient, 'get')
      .mockResolvedValue({ success: true, data: status(false) });
    const { fetchPlanStatus } = usePlanStatusStore.getState();
    const first = fetchPlanStatus({ force: true });
    const joined = fetchPlanStatus({ force: true, joinInFlight: true });
    expect(await joined).toEqual(await first);
    expect(get).toHaveBeenCalledTimes(1);

    // A plain force (after a payment) must not get an answer that may predate it.
    const before = fetchPlanStatus({ force: true });
    await Promise.all([before, fetchPlanStatus({ force: true })]);
    expect(get).toHaveBeenCalledTimes(3);
    // Nothing on its way: joining asks.
    await fetchPlanStatus({ force: true, joinInFlight: true });
    expect(get).toHaveBeenCalledTimes(4);
  });

  it('forgets every shop on clear (sign-out, shop switch)', () => {
    vi.spyOn(apiClient, 'getShopId').mockReturnValue(SHOP);
    usePlanStatusStore.getState().markPlanExpired();
    usePlanStatusStore.getState().clear();
    expect(isShopPlanExpired(usePlanStatusStore.getState(), SHOP)).toBe(false);
  });
});
