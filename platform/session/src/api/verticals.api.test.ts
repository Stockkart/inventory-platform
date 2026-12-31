import { afterEach, describe, expect, it, vi } from 'vitest';
import { apiClient } from '@inventory-platform/api-client';
import { verticalsApi } from './verticals.api';

afterEach(() => vi.restoreAllMocks());

describe('verticalsApi.listActive', () => {
  it('asks for the hidden HR type too', async () => {
    const get = vi.spyOn(apiClient, 'get').mockResolvedValue({ data: [] } as never);
    await verticalsApi.listActive();
    expect(get).toHaveBeenCalledWith('/verticals', { include: 'hr' });
  });
});
