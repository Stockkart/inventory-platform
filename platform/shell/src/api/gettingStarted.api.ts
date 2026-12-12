import { apiClient } from '@inventory-platform/api-client';
import type { ApiResponse } from '@inventory-platform/contracts';
import type { GettingStartedStatus } from '@inventory-platform/shell/types';
import { GETTING_STARTED_ENDPOINTS } from './endpoints';

export const gettingStartedApi = {
  /** Owner only; the server answers 403 for anyone else. */
  getStatus: async (): Promise<GettingStartedStatus> => {
    const response = await apiClient.get<ApiResponse<GettingStartedStatus>>(
      GETTING_STARTED_ENDPOINTS.STATUS,
    );
    return response.data;
  },
};
