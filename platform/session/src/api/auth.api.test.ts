import { beforeEach, describe, expect, it, vi } from 'vitest';
import { authApi } from './auth.api';

const client = vi.hoisted(() => ({ post: vi.fn(), setToken: vi.fn() }));
vi.mock('@inventory-platform/api-client', () => ({ apiClient: client }));

describe('authApi.requestSignupOtp', () => {
  beforeEach(() => vi.clearAllMocks());

  it('postsToSignupOtpAndNeverSetsToken', async () => {
    client.post.mockResolvedValue({
      success: true,
      data: { otpRequired: true, accessToken: 'x', resendAfterSeconds: 60 },
    });
    const res = await authApi.requestSignupOtp({ email: 'a@x.com' });
    expect(client.post).toHaveBeenCalledWith('/auth/signup/otp', { email: 'a@x.com' });
    expect(res.otpRequired).toBe(true);
    expect(client.setToken).not.toHaveBeenCalled();
  });
});
