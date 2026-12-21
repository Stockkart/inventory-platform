import axios from 'axios';
import type { ApiResponse } from '@inventory-platform/contracts';
import type { GuestMenu, GuestOrder, GuestPlaceOrderInput } from '../types/guest';

/**
 * The guest page has no login, so it must not use the shared `apiClient`: that adds a bearer token
 * and bounces a 401 to the login screen. Same base-URL rule as the mobile invoice upload.
 */
const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:8080/api/v1';
const PUBLIC_BASE_URL = `${API_BASE_URL.replace(/\/api\/v1\/?$/, '')}/api/public/cafe`;

export class GuestApiError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

async function call<T>(work: Promise<{ data: ApiResponse<T> }>): Promise<T> {
  try {
    return (await work).data.data;
  } catch (error) {
    if (axios.isAxiosError(error)) {
      const message = (error.response?.data as { message?: string } | undefined)?.message;
      throw new GuestApiError(
        message || 'Could not reach the cafe. Check your connection and try again.',
        error.response?.status ?? 0,
      );
    }
    throw error;
  }
}

const headers = (secret: string | null, idempotencyKey?: string) => ({
  ...(secret ? { 'X-Group-Secret': secret } : {}),
  ...(idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : {}),
});

export const cafeGuestApi = {
  menu: (qrToken: string): Promise<GuestMenu> =>
    call(axios.get(`${PUBLIC_BASE_URL}/t/${encodeURIComponent(qrToken)}/menu`)),

  /** The first order opens the table session; its response carries the session secret. */
  firstOrder: (
    qrToken: string,
    input: GuestPlaceOrderInput,
    idempotencyKey: string,
  ): Promise<GuestOrder> =>
    call(
      axios.post(`${PUBLIC_BASE_URL}/t/${encodeURIComponent(qrToken)}/orders`, input, {
        headers: headers(null, idempotencyKey),
      }),
    ),

  reorder: (
    secret: string,
    input: GuestPlaceOrderInput,
    idempotencyKey: string,
  ): Promise<GuestOrder> =>
    call(
      axios.post(`${PUBLIC_BASE_URL}/g/orders`, input, {
        headers: headers(secret, idempotencyKey),
      }),
    ),

  orders: (secret: string): Promise<GuestOrder[]> =>
    call(axios.get(`${PUBLIC_BASE_URL}/g/orders`, { headers: headers(secret) })),

  paidClaim: (secret: string, orderId: string): Promise<GuestOrder> =>
    call(
      axios.post(
        `${PUBLIC_BASE_URL}/g/orders/${encodeURIComponent(orderId)}/paid-claim`,
        undefined,
        { headers: headers(secret) },
      ),
    ),
};
