import { apiClient } from '@inventory-platform/api-client';
import type { ApiResponse } from '@inventory-platform/contracts';
import type {
  CreateCustomerDto,
  CustomerListResponse,
  CustomerResponse,
  UpdateCustomerDto,
} from '@inventory-platform/user/types';
import { CUSTOMER_ENDPOINTS } from './endpoints';

export type CustomersListParams = {
  page?: number;
  limit?: number;
  q?: string;
};

/** True when at least one unique identity key is present. */
export function customerHasUniqueIdentifier(input: {
  phone?: string | null;
  email?: string | null;
  gstin?: string | null;
  pan?: string | null;
  dlNo?: string | null;
}): boolean {
  return Boolean(
    input.phone?.trim() ||
      input.email?.trim() ||
      input.gstin?.trim() ||
      input.pan?.trim() ||
      input.dlNo?.trim(),
  );
}

/**
 * True when a party name carries at least one letter.
 *
 * A name made only of digits and punctuation is a phone number, an account code or a
 * mistyped field - never a person or a firm. Such a name reaches invoices, GST returns
 * and payment reminders, where "9828606899" is unusable as a bill-to.
 *
 * Letters from any script count, so Hindi and other Indian-language names pass. Digits
 * inside a name are fine: "Shop 21" and "M/s 3M India" are real names.
 */
export function partyNameHasLetters(name: string | null | undefined): boolean {
  return /\p{L}/u.test(name ?? '');
}

/** The message shown when a name is digits only, worded the same everywhere. */
export const PARTY_NAME_LETTERS_MESSAGE = 'Name must include letters, not only numbers';

export const customersApi = {
  create: async (data: CreateCustomerDto): Promise<CustomerResponse> => {
    const response = await apiClient.post<ApiResponse<CustomerResponse>>(
      CUSTOMER_ENDPOINTS.BASE,
      data,
    );
    return response.data;
  },

  list: async (params: CustomersListParams = {}): Promise<CustomerListResponse> => {
    const queryParams: Record<string, string> = {};
    if (params.page !== undefined) queryParams.page = String(params.page);
    if (params.limit !== undefined) queryParams.limit = String(params.limit);
    if (params.q) queryParams.q = params.q;
    const response = await apiClient.get<ApiResponse<CustomerListResponse>>(
      CUSTOMER_ENDPOINTS.BASE,
      Object.keys(queryParams).length > 0 ? queryParams : undefined,
    );
    return response.data;
  },

  /** Keyword search (name, phone, email, address, GSTIN, PAN, DL). */
  search: async (q: string, limit = 25): Promise<CustomerResponse[]> => {
    const trimmed = q.trim();
    if (!trimmed) return [];
    const res = await customersApi.list({ page: 0, limit, q: trimmed });
    return (res.data ?? []).filter((c) => !c.isGeneral);
  },

  update: async (customerId: string, data: UpdateCustomerDto): Promise<CustomerResponse> => {
    const response = await apiClient.patch<ApiResponse<CustomerResponse>>(
      CUSTOMER_ENDPOINTS.BY_ID(customerId),
      data,
    );
    return response.data;
  },

  searchByPhone: async (phone: string): Promise<CustomerResponse | null> => {
    try {
      const response = await apiClient.get<ApiResponse<CustomerResponse>>(
        CUSTOMER_ENDPOINTS.SEARCH,
        { phone },
      );
      return response.data;
    } catch (error: unknown) {
      if (
        error &&
        typeof error === 'object' &&
        'status' in error &&
        (error as { status?: number }).status === 404
      ) {
        return null;
      }
      throw error;
    }
  },

  searchByEmail: async (email: string): Promise<CustomerResponse | null> => {
    try {
      const response = await apiClient.get<ApiResponse<CustomerResponse>>(
        CUSTOMER_ENDPOINTS.SEARCH,
        { email },
      );
      return response.data;
    } catch (error: unknown) {
      if (
        error &&
        typeof error === 'object' &&
        'status' in error &&
        (error as { status?: number }).status === 404
      ) {
        return null;
      }
      throw error;
    }
  },
};

/** What to tell the user when a typed email or phone was not kept; null when all was saved. */
export function contactNotSavedMessage(saved: {
  emailNotSaved?: boolean | null;
  phoneNotSaved?: boolean | null;
}): string | null {
  const parts = [
    saved.emailNotSaved ? "This email couldn't be saved" : null,
    saved.phoneNotSaved ? "This phone couldn't be saved" : null,
  ].filter(Boolean);
  return parts.length ? parts.join('. ') : null;
}
