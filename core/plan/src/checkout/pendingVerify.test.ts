import { ApiError } from '@inventory-platform/api-client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  clearPendingVerify,
  isFinalVerifyRejection,
  readPendingVerify,
  savePendingVerify,
} from './pendingVerify';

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

describe('pending verify store', () => {
  beforeEach(() => vi.stubGlobal('sessionStorage', memoryStorage()));
  afterEach(() => vi.unstubAllGlobals());

  it('keeps a verify payload per order', () => {
    savePendingVerify(request);
    expect(sessionStorage.getItem('stockkart.plan.pendingVerify.o1')).not.toBeNull();
    expect(readPendingVerify('o1')).toEqual(request);
    expect(readPendingVerify('o2')).toBeNull();
  });

  it('clears it', () => {
    savePendingVerify(request);
    clearPendingVerify('o1');
    expect(readPendingVerify('o1')).toBeNull();
  });

  it('reads bad JSON or a payload for another order as nothing', () => {
    sessionStorage.setItem('stockkart.plan.pendingVerify.o1', '{nope');
    expect(readPendingVerify('o1')).toBeNull();
    sessionStorage.setItem(
      'stockkart.plan.pendingVerify.o1',
      JSON.stringify({ ...request, orderId: 'o9' }),
    );
    expect(readPendingVerify('o1')).toBeNull();
  });

  it('works without storage', () => {
    vi.stubGlobal('sessionStorage', undefined);
    expect(() => savePendingVerify(request)).not.toThrow();
    expect(readPendingVerify('o1')).toBeNull();
    expect(() => clearPendingVerify('o1')).not.toThrow();
  });
});

describe('isFinalVerifyRejection', () => {
  it('is true only for answers that will never change', () => {
    expect(
      isFinalVerifyRejection(
        new ApiError('Payment signature verification failed', { status: 400 }),
      ),
    ).toBe(true);
    expect(isFinalVerifyRejection(new ApiError('not found', { status: 404 }))).toBe(true);
    expect(isFinalVerifyRejection(new ApiError('server', { status: 500 }))).toBe(false);
    expect(isFinalVerifyRejection(new ApiError('Network error', { status: 0 }))).toBe(false);
    expect(isFinalVerifyRejection(new ApiError('session', { status: 401 }))).toBe(false);
    expect(isFinalVerifyRejection(new ApiError('role', { status: 403 }))).toBe(false);
    expect(isFinalVerifyRejection(new Error('boom'))).toBe(false);
  });
});
