import { beforeEach, describe, expect, it, vi } from 'vitest';
import { apiClient } from '@inventory-platform/api-client';
import { barcodesApi } from './barcodes.api';

vi.mock('@inventory-platform/api-client', () => ({
  apiClient: { get: vi.fn(), post: vi.fn() },
}));

describe('barcodesApi', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('listSendsSourceAndStatus', async () => {
    vi.mocked(apiClient.get).mockResolvedValue({ data: { items: [] } });

    await barcodesApi.list({ source: 'EXISTING', status: 'DELETE_REQUESTED', limit: 200 });

    expect(apiClient.get).toHaveBeenCalledWith(
      '/barcodes?status=DELETE_REQUESTED&source=EXISTING&limit=200',
    );
  });

  it('deleteCodesPostsTheCodes', async () => {
    vi.mocked(apiClient.post).mockResolvedValue({ data: { deleted: 1, skipped: 1 } });

    const result = await barcodesApi.deleteCodes(['SK1', 'SK2']);

    expect(apiClient.post).toHaveBeenCalledWith('/barcodes/delete', { codes: ['SK1', 'SK2'] });
    expect(result).toEqual({ deleted: 1, skipped: 1 });
  });

  it('requestDeleteAndRejectPostTheCodes', async () => {
    vi.mocked(apiClient.post).mockResolvedValue({ data: { requested: 2 } });

    expect(await barcodesApi.requestDelete(['SK1', 'SK2'])).toEqual({ requested: 2 });
    expect(apiClient.post).toHaveBeenCalledWith('/barcodes/delete-requests', {
      codes: ['SK1', 'SK2'],
    });

    await barcodesApi.rejectDelete(['SK1']);
    expect(apiClient.post).toHaveBeenCalledWith('/barcodes/delete-requests/reject', {
      codes: ['SK1'],
    });
  });
});
