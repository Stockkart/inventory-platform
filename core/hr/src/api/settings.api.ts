import { apiClient } from '@inventory-platform/api-client';
import type { ApiResponse } from '@inventory-platform/contracts';
import type {
  BulkHolidaysResponse,
  HolidayImportPreviewResponse,
  HolidayResponse,
  HrRolePermissionsResponse,
  HrSettingsResponse,
  HrSetupStatusResponse,
  LeaveTypeResponse,
  SaveHolidayRequest,
  SaveLeaveTypeRequest,
  UpdateHrMemberPermissionsRequest,
  UpdateHrRolePermissionsRequest,
  PayslipTemplate,
  UpdateHrSettingsRequest,
} from '@inventory-platform/hr/types';
import { downloadHrBlob, postHrHtml, type HrFile } from './download';
import { HR_ENDPOINTS } from './endpoints';

/** HR settings, holidays, leave types, role grid and setup status (`HrSettingsController` & co). */
export const hrSettingsApi = {
  getSettings: async (): Promise<HrSettingsResponse> => {
    const response = await apiClient.get<ApiResponse<HrSettingsResponse>>(HR_ENDPOINTS.SETTINGS);
    return response.data;
  },

  /**
   * Partial update; send `revision` once settings have been saved. `attendanceCapture.biometricApp`
   * needs MANAGE_SETTINGS like the rest (R1.7).
   */
  updateSettings: async (body: UpdateHrSettingsRequest): Promise<HrSettingsResponse> => {
    const response = await apiClient.put<ApiResponse<HrSettingsResponse>>(
      HR_ENDPOINTS.SETTINGS,
      body,
    );
    return response.data;
  },

  /**
   * HTML of a sample payslip in the unsaved template (MANAGE_SETTINGS, payslip-template T4): made-up
   * figures with the shop's real name, address and bill pictures.
   */
  previewPayslip: (template: PayslipTemplate): Promise<string> =>
    postHrHtml(HR_ENDPOINTS.PAYSLIP_PREVIEW, template),

  getSetupStatus: async (): Promise<HrSetupStatusResponse> => {
    const response = await apiClient.get<ApiResponse<HrSetupStatusResponse>>(
      HR_ENDPOINTS.SETUP_STATUS,
    );
    return response.data;
  },

  /** Owner only. */
  getRolePermissions: async (): Promise<HrRolePermissionsResponse> => {
    const response = await apiClient.get<ApiResponse<HrRolePermissionsResponse>>(
      HR_ENDPOINTS.ROLE_PERMISSIONS,
    );
    return response.data;
  },

  /** Owner only; roles left out keep their row, missing dependencies are added on save. */
  updateRolePermissions: async (
    body: UpdateHrRolePermissionsRequest,
  ): Promise<HrRolePermissionsResponse> => {
    const response = await apiClient.put<ApiResponse<HrRolePermissionsResponse>>(
      HR_ENDPOINTS.ROLE_PERMISSIONS,
      body,
    );
    return response.data;
  },

  /** Owner only; `body` null puts the person back on their role's permissions. */
  updateMemberPermissions: async (
    userId: string,
    body: UpdateHrMemberPermissionsRequest | null,
  ): Promise<HrRolePermissionsResponse> => {
    const url = HR_ENDPOINTS.MEMBER_PERMISSIONS(userId);
    const response = body
      ? await apiClient.put<ApiResponse<HrRolePermissionsResponse>>(url, body)
      : await apiClient.delete<ApiResponse<HrRolePermissionsResponse>>(url);
    return response.data;
  },

  listHolidays: async (year?: number): Promise<HolidayResponse[]> => {
    const response = await apiClient.get<ApiResponse<HolidayResponse[]>>(
      HR_ENDPOINTS.HOLIDAYS,
      year != null ? { year: String(year) } : undefined,
    );
    return response.data ?? [];
  },

  createHoliday: async (body: SaveHolidayRequest): Promise<HolidayResponse> => {
    const response = await apiClient.post<ApiResponse<HolidayResponse>>(
      HR_ENDPOINTS.HOLIDAYS,
      body,
    );
    return response.data;
  },

  updateHoliday: async (id: string, body: SaveHolidayRequest): Promise<HolidayResponse> => {
    const response = await apiClient.put<ApiResponse<HolidayResponse>>(
      HR_ENDPOINTS.HOLIDAY_BY_ID(id),
      body,
    );
    return response.data;
  },

  /** Excel template with Date and Name and three example holidays of `year` (MANAGE_SETTINGS). */
  downloadHolidayTemplate: (year: number): Promise<HrFile> =>
    downloadHrBlob(HR_ENDPOINTS.HOLIDAY_TEMPLATE, { year: String(year) }, `holidays-${year}.xlsx`),

  /** What an uploaded .xlsx would add; nothing is saved (MANAGE_SETTINGS). */
  previewHolidayImport: async (file: File): Promise<HolidayImportPreviewResponse> => {
    const form = new FormData();
    form.append('file', file);
    const response = await apiClient.post<ApiResponse<HolidayImportPreviewResponse>>(
      HR_ENDPOINTS.HOLIDAY_IMPORT_PREVIEW,
      form,
      { headers: { 'Content-Type': 'multipart/form-data' } },
    );
    return response.data;
  },

  /** Adds every date that is not a holiday yet and skips the rest (MANAGE_SETTINGS). */
  bulkCreateHolidays: async (holidays: SaveHolidayRequest[]): Promise<BulkHolidaysResponse> => {
    const response = await apiClient.post<ApiResponse<BulkHolidaysResponse>>(
      HR_ENDPOINTS.HOLIDAYS_BULK,
      { holidays },
    );
    return response.data;
  },

  deleteHoliday: async (id: string): Promise<void> => {
    await apiClient.delete<ApiResponse<void>>(HR_ENDPOINTS.HOLIDAY_BY_ID(id));
  },

  listLeaveTypes: async (): Promise<LeaveTypeResponse[]> => {
    const response = await apiClient.get<ApiResponse<LeaveTypeResponse[]>>(
      HR_ENDPOINTS.LEAVE_TYPES,
    );
    return response.data ?? [];
  },

  createLeaveType: async (body: SaveLeaveTypeRequest): Promise<LeaveTypeResponse> => {
    const response = await apiClient.post<ApiResponse<LeaveTypeResponse>>(
      HR_ENDPOINTS.LEAVE_TYPES,
      body,
    );
    return response.data;
  },

  /** Also used to deactivate (`active: false`); there is no delete. */
  updateLeaveType: async (id: string, body: SaveLeaveTypeRequest): Promise<LeaveTypeResponse> => {
    const response = await apiClient.put<ApiResponse<LeaveTypeResponse>>(
      HR_ENDPOINTS.LEAVE_TYPE_BY_ID(id),
      body,
    );
    return response.data;
  },
};
