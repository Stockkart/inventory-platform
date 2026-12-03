import { apiClient } from '@inventory-platform/api-client';
import type { ApiResponse } from '@inventory-platform/contracts';
import type {
  CreateNoticeRequest,
  NoticeListParams,
  NoticeRecipientResponse,
  NoticeResponse,
  NoticesPageResponse,
} from '@inventory-platform/hr/types';
import { HR_ENDPOINTS } from './endpoints';

/** Notices (team-app-requests-notices R3.1–R3.2); every call needs SEND_NOTICES. */
export const noticesApi = {
  /** Sent notices, newest first, with read counts. */
  list: async (params: NoticeListParams): Promise<NoticesPageResponse> => {
    const query: Record<string, string> = {};
    if (params.page != null) query.page = String(params.page);
    if (params.size != null) query.size = String(params.size);
    const response = await apiClient.get<ApiResponse<NoticesPageResponse>>(
      HR_ENDPOINTS.NOTICES,
      query,
    );
    return response.data;
  },

  /** Who a notice can go to: active employees on the Stockkart Team app, without the caller. */
  recipients: async (): Promise<NoticeRecipientResponse[]> => {
    const response = await apiClient.get<ApiResponse<NoticeRecipientResponse[]>>(
      HR_ENDPOINTS.NOTICE_RECIPIENTS,
    );
    return response.data;
  },

  /** One notice with who it went to and who read it. */
  get: async (id: string): Promise<NoticeResponse> => {
    const response = await apiClient.get<ApiResponse<NoticeResponse>>(
      HR_ENDPOINTS.NOTICE_BY_ID(id),
    );
    return response.data;
  },

  send: async (body: CreateNoticeRequest): Promise<NoticeResponse> => {
    const response = await apiClient.post<ApiResponse<NoticeResponse>>(HR_ENDPOINTS.NOTICES, body);
    return response.data;
  },

  /** Gone from the app; withdrawing twice changes nothing. */
  withdraw: async (id: string): Promise<NoticeResponse> => {
    const response = await apiClient.post<ApiResponse<NoticeResponse>>(
      HR_ENDPOINTS.NOTICE_WITHDRAW(id),
    );
    return response.data;
  },
};
