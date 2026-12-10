import { apiClient } from '@inventory-platform/api-client';
import type { ApiResponse } from '@inventory-platform/contracts';
import { INVENTORY_ENDPOINTS } from './endpoints';
import type { PurchaseSuggestionsResponse } from '../model/purchaseSuggestions.types';

/** Restock: how many of each product to order. All the maths happens on the server. */
export const purchaseSuggestionsApi = {
  get: async (coverDays: number): Promise<PurchaseSuggestionsResponse> => {
    const response = await apiClient.get<ApiResponse<PurchaseSuggestionsResponse>>(
      INVENTORY_ENDPOINTS.PURCHASE_SUGGESTIONS,
      { days: String(coverDays) },
    );
    return response.data;
  },
};
