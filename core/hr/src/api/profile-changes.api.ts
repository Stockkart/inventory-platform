import { apiClient } from '@inventory-platform/api-client';
import type { ApiResponse } from '@inventory-platform/contracts';
import type {
  DecideProfileChangeRequest,
  ProfileChangeRequestResponse,
  ProfileChangeStatus,
} from '@inventory-platform/hr/types';
import { HR_ENDPOINTS } from './endpoints';

/**
 * Workers' name and phone changes waiting for approval (`ProfileChangeController`,
 * ADD_EDIT_EMPLOYEES on every call). A refusal with 409 means the worker sent newer values under a
 * new id, or another approver got there first: reload the list.
 */
export const profileChangesApi = {
  /** One status (default PENDING), newest first, at most 100. */
  list: async (
    status: ProfileChangeStatus = 'PENDING',
  ): Promise<ProfileChangeRequestResponse[]> => {
    const response = await apiClient.get<ApiResponse<ProfileChangeRequestResponse[]>>(
      HR_ENDPOINTS.PROFILE_CHANGES,
      { status },
    );
    return response.data ?? [];
  },

  /** Applies the name and phone to the login and the employee together. */
  decide: async (
    id: string,
    decision: 'approve' | 'reject',
    body: DecideProfileChangeRequest = {},
  ): Promise<ProfileChangeRequestResponse> => {
    const response = await apiClient.post<ApiResponse<ProfileChangeRequestResponse>>(
      HR_ENDPOINTS.PROFILE_CHANGE_DECISION(id, decision),
      body,
    );
    return response.data;
  },
};
