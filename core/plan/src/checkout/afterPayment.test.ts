import { ApiError } from '@inventory-platform/api-client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { leavesForResult, verifyThenResultPath } from './afterPayment';
import { readPendingVerify } from './pendingVerify';

const request = {
  orderId: 'o1',
  razorpayPaymentId: 'pay_1',
  razorpayOrderId: 'order_rzp_1',
  razorpaySignature: 'sig',
};

function memoryStorage(): Storage {
  const data = new Map<string, string>();
  return {
    get length() {
      return data.size;
    },
    clear: () => data.clear(),
    getItem: (k) => data.get(k) ?? null,
    key: (i) => [...data.keys()][i] ?? null,
    removeItem: (k) => void data.delete(k),
    setItem: (k, v) => void data.set(k, v),
  };
}

describe('verifyThenResultPath', () => {
  beforeEach(() => vi.stubGlobal('sessionStorage', memoryStorage()));
  afterEach(() => vi.unstubAllGlobals());

  it('goes to the result page after a verified payment, saving nothing', async () => {
    const verify = vi.fn().mockResolvedValue({ phase: 'FULFILLED' });
    await expect(verifyThenResultPath(request, verify)).resolves.toBe(
      '/dashboard/plan-payment/result?orderId=o1',
    );
    expect(verify).toHaveBeenCalledWith(request);
    expect(readPendingVerify('o1')).toBeNull();
  });

  it('goes to the result page when verify fails after payment, keeping it to confirm later', async () => {
    const verify = vi.fn().mockRejectedValue(new ApiError('Network error', { status: 0 }));
    await expect(verifyThenResultPath(request, verify)).resolves.toBe(
      '/dashboard/plan-payment/result?orderId=o1',
    );
    expect(readPendingVerify('o1')).toEqual(request);
  });

  it('saves nothing when verify rejects the payment for good', async () => {
    const verify = vi
      .fn()
      .mockRejectedValue(new ApiError('Payment signature verification failed', { status: 400 }));
    await expect(verifyThenResultPath(request, verify)).resolves.toBe(
      '/dashboard/plan-payment/result?orderId=o1',
    );
    expect(readPendingVerify('o1')).toBeNull();
  });
});

describe('leavesForResult', () => {
  it('leaves the payment page for an order that is paid or being applied', () => {
    expect(leavesForResult({ phase: 'FULFILLED' })).toBe(true);
    expect(leavesForResult({ phase: 'PROCESSING' })).toBe(true);
    expect(leavesForResult({ status: 'PAID' })).toBe(true);
  });

  it('stays for an open or closed order', () => {
    expect(leavesForResult({ phase: 'AWAITING_PAYMENT' })).toBe(false);
    expect(leavesForResult({ phase: 'ENDED' })).toBe(false);
    expect(leavesForResult({ phase: 'FAILED' })).toBe(false);
  });
});
