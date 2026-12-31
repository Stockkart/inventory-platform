import { AxiosError, type AxiosResponse, type InternalAxiosRequestConfig } from 'axios';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { apiClient } from './client';

/** Answer every call with a 402 carrying `data`, below the client's own interceptors. */
function answer402(data: unknown) {
  const { axiosInstance } = apiClient as unknown as {
    axiosInstance: { defaults: { adapter: unknown } };
  };
  axiosInstance.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
    const response = { status: 402, statusText: '', data, headers: {}, config } as AxiosResponse;
    throw new AxiosError('402', 'ERR_BAD_REQUEST', config, {}, response);
  };
}

afterEach(() => apiClient.setPlanExpiredHandler(null));

describe('402 answers', () => {
  it('keeps a full staff limit apart from an expired plan, with its message and details', async () => {
    const expired = vi.fn();
    apiClient.setPlanExpiredHandler(expired);
    const message = 'Your plan covers 3 staff. Add extra staff to add more people.';
    answer402({
      success: false,
      error: message,
      data: {
        message,
        code: 'HR_STAFF_LIMIT_REACHED',
        details: { staffLimit: 3, staffCount: 3 },
      },
    });

    await expect(apiClient.post('/hr/employees', {})).rejects.toMatchObject({
      message,
      status: 402,
      code: 'HR_STAFF_LIMIT_REACHED',
      details: { staffLimit: 3, staffCount: 3 },
    });
    expect(expired).not.toHaveBeenCalled();
  });

  it('still reports a 402 without a code as an expired plan', async () => {
    const expired = vi.fn();
    apiClient.setPlanExpiredHandler(expired);
    answer402({ success: false, error: 'Your plan has expired' });

    await expect(apiClient.get('/hr/employees')).rejects.toMatchObject({ status: 402 });
    expect(expired).toHaveBeenCalledTimes(1);
  });
});
