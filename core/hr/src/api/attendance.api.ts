import { apiClient } from '@inventory-platform/api-client';
import type { ApiResponse } from '@inventory-platform/contracts';
import type {
  AttendanceRequestListParams,
  AttendanceRequestResponse,
  AttendanceRequestsPageResponse,
  DecideAttendanceRequestRequest,
  AttendanceHistoryResponse,
  AttendanceRowResponse,
  DailyRegisterResponse,
  MarkUnmarkedPresentRequest,
  MarkUnmarkedPresentResponse,
  MonthRegisterResponse,
  PunchResponse,
  RederiveAttendanceResponse,
  SaveAttendanceDaysRequest,
} from '@inventory-platform/hr/types';
import { downloadHrBlob, type HrFile } from './download';
import { HR_ENDPOINTS } from './endpoints';

/** Attendance registers and marks (`AttendanceController`). */
export const attendanceApi = {
  /** MARK_ATTENDANCE: workers' attendance requests, newest first, and the waiting count. */
  requests: async (
    params: AttendanceRequestListParams,
  ): Promise<AttendanceRequestsPageResponse> => {
    const query: Record<string, string> = {};
    if (params.status) query.status = params.status;
    if (params.page != null) query.page = String(params.page);
    if (params.size != null) query.size = String(params.size);
    const response = await apiClient.get<ApiResponse<AttendanceRequestsPageResponse>>(
      HR_ENDPOINTS.ATTENDANCE_REQUESTS,
      query,
    );
    return response.data;
  },

  /** MARK_ATTENDANCE: approve (times default to the asked ones) or reject with a note. */
  decideRequest: async (
    id: string,
    decision: 'approve' | 'reject',
    body: DecideAttendanceRequestRequest,
  ): Promise<AttendanceRequestResponse> => {
    const response = await apiClient.post<ApiResponse<AttendanceRequestResponse>>(
      HR_ENDPOINTS.ATTENDANCE_REQUEST_DECIDE(id, decision),
      body,
    );
    return response.data;
  },

  /** VIEW_ATTENDANCE; `asOf` defaults to today on the server. */
  daily: async (asOf?: string): Promise<DailyRegisterResponse> => {
    const response = await apiClient.get<ApiResponse<DailyRegisterResponse>>(
      HR_ENDPOINTS.ATTENDANCE_DAILY,
      asOf ? { asOf } : undefined,
    );
    return response.data;
  },

  /**
   * MARK_ATTENDANCE; ≤ 500 rows, unchanged rows are skipped server-side too. A row whose
   * `markReasonRequired` was true must carry `reason` (+ `reasonText` for OTHER), else 400 and
   * nothing is written (R7.2–R7.4).
   */
  saveDays: async (body: SaveAttendanceDaysRequest): Promise<AttendanceRowResponse[]> => {
    const response = await apiClient.put<ApiResponse<AttendanceRowResponse[]>>(
      HR_ENDPOINTS.ATTENDANCE_DAYS,
      body,
    );
    return response.data ?? [];
  },

  /** MARK_ATTENDANCE; one `reason` for the call when a paired employee is among those marked (R7.2). */
  markUnmarkedPresent: async (
    body: MarkUnmarkedPresentRequest,
  ): Promise<MarkUnmarkedPresentResponse> => {
    const response = await apiClient.post<ApiResponse<MarkUnmarkedPresentResponse>>(
      HR_ENDPOINTS.ATTENDANCE_MARK_UNMARKED_PRESENT,
      body,
    );
    return response.data;
  },

  /** VIEW_ATTENDANCE; `employeeId` narrows the register to one person (calendar view). */
  month: async (period: string, employeeId?: string): Promise<MonthRegisterResponse> => {
    const params: Record<string, string> = { period };
    if (employeeId) params.employeeId = employeeId;
    const response = await apiClient.get<ApiResponse<MonthRegisterResponse>>(
      HR_ENDPOINTS.ATTENDANCE_MONTH,
      params,
    );
    return response.data;
  },

  /** MARK_ATTENDANCE. */
  history: async (employeeId: string, date: string): Promise<AttendanceHistoryResponse> => {
    const response = await apiClient.get<ApiResponse<AttendanceHistoryResponse>>(
      HR_ENDPOINTS.ATTENDANCE_HISTORY,
      { employeeId, date },
    );
    return response.data;
  },

  /** VIEW_ATTENDANCE: every punch of one employee-day, oldest first. */
  punches: async (employeeId: string, date: string): Promise<PunchResponse[]> => {
    const response = await apiClient.get<ApiResponse<PunchResponse[]>>(
      HR_ENDPOINTS.ATTENDANCE_PUNCHES,
      { employeeId, date },
    );
    return response.data ?? [];
  },

  /**
   * MARK_ATTENDANCE: work out the punch days of salary month `period` (YYYY-MM) again; hand
   * marks are left as they are. 409 when the month's payroll is finalised or closed.
   */
  rederive: async (period: string): Promise<RederiveAttendanceResponse> => {
    const response = await apiClient.post<ApiResponse<RederiveAttendanceResponse>>(
      HR_ENDPOINTS.ATTENDANCE_REDERIVE,
      undefined,
      { params: { period } },
    );
    return response.data;
  },

  /** VIEW_ATTENDANCE: the month register as Excel (may answer 503 "busy" under load). */
  monthExport: (period: string): Promise<HrFile> =>
    downloadHrBlob(HR_ENDPOINTS.ATTENDANCE_MONTH_EXPORT, { period }, `attendance-${period}.xlsx`),
};
