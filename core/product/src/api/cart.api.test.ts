import { beforeEach, describe, expect, it, vi } from 'vitest';
import { apiClient } from '@inventory-platform/api-client';
import { cartApi } from './cart.api';

vi.mock('@inventory-platform/api-client', () => ({ apiClient: { get: vi.fn() } }));

describe('cartApi.get', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(apiClient.get).mockResolvedValue({ data: {} });
  });

  it('asksForTheLatestBillWithoutTableBills', async () => {
    await cartApi.get(undefined, { excludeTableBills: true });
    expect(apiClient.get).toHaveBeenCalledWith('/cart', { excludeTableBills: 'true' });
  });

  it('sendsNoFlagUnlessAsked', async () => {
    await cartApi.get();
    await cartApi.get(undefined, { excludeTableBills: false });
    await cartApi.get('p1');
    expect(vi.mocked(apiClient.get).mock.calls).toEqual([
      ['/cart', undefined],
      ['/cart', undefined],
      ['/cart', { purchaseId: 'p1' }],
    ]);
  });
});
