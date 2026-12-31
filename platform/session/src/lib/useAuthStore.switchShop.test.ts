import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useAuthStore } from './useAuthStore';
import { usePlanStatusStore } from './usePlanStatusStore';

const api = vi.hoisted(() => ({ setActiveShop: vi.fn(), getCurrentUser: vi.fn() }));
vi.mock('../api/auth.api', () => ({ authApi: { getCurrentUser: api.getCurrentUser } }));
vi.mock('../api/users.api', () => ({ usersApi: { setActiveShop: api.setActiveShop } }));
vi.mock('@inventory-platform/api-client', () => ({
  apiClient: { setToken: vi.fn(), setShopId: vi.fn(), getShopId: vi.fn(() => 'shop-1') },
}));

const status = { shopId: 'shop-1', verticalId: 'hr' };

describe('switchActiveShop', () => {
  beforeEach(() => {
    useAuthStore.setState({ user: { userId: 'u1', role: 'OWNER', shopId: 'shop-1' } });
    usePlanStatusStore.setState({ byShopId: { 'shop-1': status as never } });
  });

  it('keeps what is known about the current shop when the switch fails', async () => {
    api.setActiveShop.mockRejectedValue(new Error('offline'));
    await expect(useAuthStore.getState().switchActiveShop('shop-2')).rejects.toThrow('offline');
    expect(useAuthStore.getState().user?.shopId).toBe('shop-1');
    expect(usePlanStatusStore.getState().byShopId['shop-1']).toEqual(status);
  });

  it('forgets it once the switch has worked', async () => {
    api.setActiveShop.mockResolvedValue(undefined);
    api.getCurrentUser.mockResolvedValue({ userId: 'u1', role: 'OWNER', shopId: 'shop-2' });
    await useAuthStore.getState().switchActiveShop('shop-2');
    expect(useAuthStore.getState().user?.shopId).toBe('shop-2');
    expect(usePlanStatusStore.getState().byShopId).toEqual({});
  });
});
