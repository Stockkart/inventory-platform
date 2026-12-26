import { apiClient } from '@inventory-platform/api-client';
import type { ApiResponse } from '@inventory-platform/contracts';
import type {
  LoyaltyJoinCode,
  LoyaltyJoinCodeRequest,
  LoyaltyMember,
  LoyaltySettings,
} from '@inventory-platform/user/types';
import { LOYALTY_ENDPOINTS } from './endpoints';

export const loyaltyApi = {
  settings: async (): Promise<LoyaltySettings> => {
    const response = await apiClient.get<ApiResponse<LoyaltySettings>>(LOYALTY_ENDPOINTS.SETTINGS);
    return response.data;
  },

  updateSettings: async (enabled: boolean): Promise<LoyaltySettings> => {
    const response = await apiClient.put<ApiResponse<LoyaltySettings>>(LOYALTY_ENDPOINTS.SETTINGS, {
      enabled,
    });
    return response.data;
  },

  lookup: async (phone: string): Promise<LoyaltyMember> => {
    const response = await apiClient.post<ApiResponse<LoyaltyMember>>(LOYALTY_ENDPOINTS.LOOKUP, {
      phone,
    });
    return response.data;
  },

  sendJoinCode: async (data: LoyaltyJoinCodeRequest): Promise<LoyaltyJoinCode> => {
    const response = await apiClient.post<ApiResponse<LoyaltyJoinCode>>(
      LOYALTY_ENDPOINTS.JOIN_CODE,
      data,
    );
    return response.data;
  },

  join: async (email: string, code: string): Promise<LoyaltyMember> => {
    const response = await apiClient.post<ApiResponse<LoyaltyMember>>(LOYALTY_ENDPOINTS.MEMBERS, {
      email,
      code,
    });
    return response.data;
  },
};
