import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '@inventory-platform/api-client';
import { plansApi } from './plans.api';

const get = vi.hoisted(() => vi.fn());
vi.mock('@inventory-platform/api-client', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@inventory-platform/api-client')>()),
  apiClient: { get },
}));

beforeEach(() => {
  get.mockReset();
});

describe('plansApi.listForShop', () => {
  it("asks for the plans of the shop's business type only", async () => {
    get.mockResolvedValue({ data: [{ id: 'a' }] });
    expect(await plansApi.listForShop()).toEqual([{ id: 'a' }]);
    expect(get.mock.calls).toEqual([['/plans/shop/available']]);
  });

  it('uses the public list on an API without that address', async () => {
    get.mockImplementation(async (path: string) => {
      if (path === '/plans') return { data: [{ id: 'b' }] };
      throw new ApiError('Not found', { status: 404 });
    });
    expect(await plansApi.listForShop()).toEqual([{ id: 'b' }]);
  });

  it('reports any other failure', async () => {
    get.mockRejectedValue(new ApiError('Busy', { status: 503 }));
    await expect(plansApi.listForShop()).rejects.toThrow('Busy');
    expect(get).toHaveBeenCalledTimes(1);
  });
});
