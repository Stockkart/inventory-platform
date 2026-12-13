import { apiClient } from '@inventory-platform/api-client';
import type { ApiResponse } from '@inventory-platform/contracts';
import type { TutorialResourceResponse } from '@inventory-platform/shell/types';
import { RESOURCE_ENDPOINTS } from './endpoints';

export const resourcesApi = {
  list: async (): Promise<TutorialResourceResponse[]> => {
    const response = await apiClient.get<ApiResponse<TutorialResourceResponse[]>>(
      RESOURCE_ENDPOINTS.BASE,
    );
    return response.data;
  },

  getByKey: async (videoKey: string): Promise<TutorialResourceResponse> => {
    const response = await apiClient.get<ApiResponse<TutorialResourceResponse>>(
      RESOURCE_ENDPOINTS.BY_KEY(videoKey),
    );
    return response.data;
  },

  /**
   * Videos for a dashboard page. `vertical` (e.g. `cafe`) hides videos made for other shops;
   * `media: 'r2'` tells the API this client plays hosted MP4s (older builds never send it, so they
   * are not given videos they cannot play).
   */
  listForRoute: async (
    path: string,
    vertical?: string | null,
  ): Promise<TutorialResourceResponse[]> => {
    const response = await apiClient.get<ApiResponse<TutorialResourceResponse[]>>(
      RESOURCE_ENDPOINTS.FOR_ROUTE,
      vertical ? { path, vertical, media: 'r2' } : { path, media: 'r2' },
    );
    return response.data;
  },
};
