import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
} from '@tanstack/react-query';
import {
  onServerSignal,
  useAuthStore,
  useNotify,
  useShopAccessStore,
} from '@inventory-platform/session';
import {
  MAX_ATTENDANCE_ROWS,
  MAX_PAYSLIP_EMAIL_LINES,
  chunkRows,
  type AdvanceResponse,
  type AttendanceRowResponse,
  type PayrollLineResponse,
  type PayrollRunResponse,
  type RecordAdvanceRequest,
  type SavePayrollAdjustmentsRequest,
  type LeaveDecision,
  type LeavePreviewParams,
  type LeaveRequestListParams,
  type LeaveRequestResponse,
  type MarkUnmarkedPresentRequest,
  type MarkUnmarkedPresentResponse,
  type RederiveAttendanceResponse,
  type RecordLeaveRequest,
  type SaveAttendanceDayRow,
  type EmailPayslipsResponse,
  type HrNotificationResponse,
  type MyLeavePreviewParams,
  type RecordSalaryPaymentsRequest,
  type RequestLeaveRequest,
  type SalaryPaymentsResponse,
} from '@inventory-platform/hr/types';
import type {
  AddSalaryRevisionRequest,
  AttendanceRequestListParams,
  AttendanceRequestResponse,
  CreateNoticeRequest,
  DecideAttendanceRequestRequest,
  NoticeListParams,
  NoticeResponse,
  ApproveJoinRequestRequest,
  BulkHolidaysResponse,
  BulkJoinResult,
  EmployeeListParams,
  EmployeeResponse,
  ExitEmployeeRequest,
  HolidayResponse,
  HrRolePermissionsResponse,
  HrSettingsResponse,
  JoinRequestDecision,
  JoinRequestListParams,
  LeaveTypeResponse,
  PairingCodeResponse,
  PayslipTemplate,
  ProfileChangeRequestResponse,
  ProfileChangeStatus,
  PairingStateResponse,
  SaveEmployeeRequest,
  SaveHolidayRequest,
  SaveLeaveTypeRequest,
  ShiftChangeRequest,
  ShiftChangeResponse,
  UpdateHrMemberPermissionsRequest,
  UpdateHrRolePermissionsRequest,
  UpdateHrSettingsRequest,
} from '@inventory-platform/hr/types';
import {
  APP_HEALTH_POLL_MS,
  JOIN_REQUESTS_POLL_MS,
  normaliseRejectReason,
} from '@inventory-platform/hr/types';
import { advancesApi } from '../api/advances.api';
import { attendanceApi } from '../api/attendance.api';
import { employeesApi } from '../api/employees.api';
import { joinRequestsApi } from '../api/join-requests.api';
import { leaveApi } from '../api/leave.api';
import { meApi } from '../api/me.api';
import { noticesApi } from '../api/notices.api';
import { pairingApi } from '../api/pairing.api';
import { payrollApi } from '../api/payroll.api';
import { profileChangesApi } from '../api/profile-changes.api';
import { hrSettingsApi } from '../api/settings.api';
import { hrKeys } from './keys';

/** Active shop of the signed-in user; HR queries stay disabled until it is known. */
export function useHrShopId(): string {
  return useAuthStore((s) => s.user?.shopId ?? '');
}

/** Every HR write can change setup status, lists and details, so refresh the shop's HR tree. */
function invalidateShop(queryClient: QueryClient, shopId: string) {
  return queryClient.invalidateQueries({ queryKey: hrKeys.shop(shopId) });
}

// ---- settings ----

export function useHrSettingsQuery(enabled = true) {
  const shopId = useHrShopId();
  return useQuery({
    queryKey: hrKeys.settings(shopId),
    queryFn: () => hrSettingsApi.getSettings(),
    enabled: Boolean(shopId) && enabled,
  });
}

export function useUpdateHrSettingsMutation() {
  const shopId = useHrShopId();
  const queryClient = useQueryClient();
  return useMutation<HrSettingsResponse, Error, UpdateHrSettingsRequest>({
    mutationFn: (body) => hrSettingsApi.updateSettings(body),
    onSuccess: (saved) => {
      // Put the fresh revision in the cache right away so a quick second save is not stale.
      queryClient.setQueryData(hrKeys.settings(shopId), saved);
      void invalidateShop(queryClient, shopId);
    },
  });
}

/**
 * HTML of a sample payslip in an unsaved template (payslip-template T4). The last page stays up
 * while the next one loads; null = do not ask (the template is not valid yet).
 */
export function usePayslipPreviewQuery(template: PayslipTemplate | null) {
  const shopId = useHrShopId();
  return useQuery({
    queryKey: hrKeys.payslipPreview(shopId, template),
    queryFn: () => hrSettingsApi.previewPayslip(template as PayslipTemplate),
    enabled: Boolean(shopId) && template != null,
    placeholderData: keepPreviousData,
    retry: false,
  });
}

export function useHrSetupStatusQuery(enabled = true) {
  const shopId = useHrShopId();
  return useQuery({
    queryKey: hrKeys.setupStatus(shopId),
    queryFn: () => hrSettingsApi.getSetupStatus(),
    enabled: Boolean(shopId) && enabled,
  });
}

// ---- role grid (owner only) ----

export function useHrRolePermissionsQuery(enabled = true) {
  const shopId = useHrShopId();
  return useQuery({
    queryKey: hrKeys.rolePermissions(shopId),
    queryFn: () => hrSettingsApi.getRolePermissions(),
    enabled: Boolean(shopId) && enabled,
  });
}

export function useUpdateHrRolePermissionsMutation() {
  const shopId = useHrShopId();
  const queryClient = useQueryClient();
  return useMutation<HrRolePermissionsResponse, Error, UpdateHrRolePermissionsRequest>({
    mutationFn: (body) => hrSettingsApi.updateRolePermissions(body),
    onSuccess: (saved) => {
      queryClient.setQueryData(hrKeys.rolePermissions(shopId), saved);
      void invalidateShop(queryClient, shopId);
      // The grid feeds `/shops/me/access` (nav, buttons), so reload it through the session store.
      void useShopAccessStore.getState().fetchAccess({ force: true });
    },
  });
}

/** Saves one person's own permissions, or (`body` null) puts them back on their role's. */
export function useUpdateHrMemberPermissionsMutation() {
  const shopId = useHrShopId();
  const queryClient = useQueryClient();
  return useMutation<
    HrRolePermissionsResponse,
    Error,
    { userId: string; body: UpdateHrMemberPermissionsRequest | null }
  >({
    mutationFn: ({ userId, body }) => hrSettingsApi.updateMemberPermissions(userId, body),
    onSuccess: (saved) => {
      queryClient.setQueryData(hrKeys.rolePermissions(shopId), saved);
    },
  });
}

// ---- holidays ----

export function useHolidaysQuery(year: number, enabled = true) {
  const shopId = useHrShopId();
  return useQuery({
    queryKey: hrKeys.holidays(shopId, year),
    queryFn: () => hrSettingsApi.listHolidays(year),
    enabled: Boolean(shopId) && enabled,
  });
}

export function useSaveHolidayMutation() {
  const shopId = useHrShopId();
  const queryClient = useQueryClient();
  return useMutation<HolidayResponse, Error, { id?: string; body: SaveHolidayRequest }>({
    mutationFn: ({ id, body }) =>
      id ? hrSettingsApi.updateHoliday(id, body) : hrSettingsApi.createHoliday(body),
    onSuccess: () => void invalidateShop(queryClient, shopId),
  });
}

/** Bulk save of an import preview's New rows. */
export function useBulkCreateHolidaysMutation() {
  const shopId = useHrShopId();
  const queryClient = useQueryClient();
  return useMutation<BulkHolidaysResponse, Error, SaveHolidayRequest[]>({
    mutationFn: (holidays) => hrSettingsApi.bulkCreateHolidays(holidays),
    onSuccess: () => void invalidateShop(queryClient, shopId),
  });
}

export function useDeleteHolidayMutation() {
  const shopId = useHrShopId();
  const queryClient = useQueryClient();
  return useMutation<void, Error, string>({
    mutationFn: (id) => hrSettingsApi.deleteHoliday(id),
    onSuccess: () => void invalidateShop(queryClient, shopId),
  });
}

// ---- leave types ----

export function useLeaveTypesQuery(enabled = true) {
  const shopId = useHrShopId();
  return useQuery({
    queryKey: hrKeys.leaveTypes(shopId),
    queryFn: () => hrSettingsApi.listLeaveTypes(),
    enabled: Boolean(shopId) && enabled,
  });
}

export function useSaveLeaveTypeMutation() {
  const shopId = useHrShopId();
  const queryClient = useQueryClient();
  return useMutation<LeaveTypeResponse, Error, { id?: string; body: SaveLeaveTypeRequest }>({
    mutationFn: ({ id, body }) =>
      id ? hrSettingsApi.updateLeaveType(id, body) : hrSettingsApi.createLeaveType(body),
    onSuccess: () => void invalidateShop(queryClient, shopId),
  });
}

// ---- employees ----

export function useEmployeesQuery(params: EmployeeListParams, enabled = true) {
  const shopId = useHrShopId();
  return useQuery({
    queryKey: hrKeys.employeeList(shopId, params),
    queryFn: () => employeesApi.list(params),
    enabled: Boolean(shopId) && enabled,
    placeholderData: keepPreviousData,
  });
}

export function useEmployeeDesignationsQuery(enabled = true) {
  const shopId = useHrShopId();
  return useQuery({
    queryKey: hrKeys.designations(shopId),
    queryFn: () => employeesApi.designations(),
    enabled: Boolean(shopId) && enabled,
  });
}

export function useEmployeeQuery(id: string | undefined) {
  const shopId = useHrShopId();
  return useQuery({
    queryKey: hrKeys.employee(shopId, id ?? ''),
    // `enabled` guarantees an id here; the fallback only satisfies the type.
    queryFn: () => employeesApi.get(id ?? ''),
    enabled: Boolean(shopId) && Boolean(id),
  });
}

export function useLinkableLoginsQuery(enabled = true) {
  const shopId = useHrShopId();
  return useQuery({
    queryKey: hrKeys.linkableLogins(shopId),
    queryFn: () => employeesApi.linkableLogins(),
    enabled: Boolean(shopId) && enabled,
  });
}

/** Page size cap of `GET /employees`. */
const EMPLOYEE_PAGE_MAX = 100;
/** 1,000 active employees max (backend cap) plus exited ones; stop after this many pages. */
const EMPLOYEE_OPTION_PAGES = 20;

/**
 * Every employee (active and exited) for pickers, read 100 at a time. VIEW_EMPLOYEES; advances and
 * payroll users always have it (backend `HrPermission.requires`).
 */
export function useEmployeeOptionsQuery(enabled = true) {
  const shopId = useHrShopId();
  return useQuery({
    queryKey: hrKeys.employeeOptions(shopId),
    queryFn: async () => {
      const all: EmployeeResponse[] = [];
      for (let page = 0; page < EMPLOYEE_OPTION_PAGES; page += 1) {
        const res = await employeesApi.list({ page, size: EMPLOYEE_PAGE_MAX });
        all.push(...res.items);
        if (page + 1 >= res.page.totalPages) break;
      }
      return all;
    },
    enabled: Boolean(shopId) && enabled,
    staleTime: 60_000,
  });
}

/** After a write, seed the detail cache with the server copy (fresh `revision`), then refresh. */
function onEmployeeSaved(queryClient: QueryClient, shopId: string, saved: EmployeeResponse) {
  queryClient.setQueryData(hrKeys.employee(shopId, saved.id), saved);
  void invalidateShop(queryClient, shopId);
}

export function useCreateEmployeeMutation() {
  const shopId = useHrShopId();
  const queryClient = useQueryClient();
  return useMutation<EmployeeResponse, Error, SaveEmployeeRequest>({
    mutationFn: (body) => employeesApi.create(body),
    onSuccess: (saved) => onEmployeeSaved(queryClient, shopId, saved),
  });
}

export function useUpdateEmployeeMutation() {
  const shopId = useHrShopId();
  const queryClient = useQueryClient();
  return useMutation<EmployeeResponse, Error, { id: string; body: SaveEmployeeRequest }>({
    mutationFn: ({ id, body }) => employeesApi.update(id, body),
    onSuccess: (saved) => onEmployeeSaved(queryClient, shopId, saved),
  });
}

export function useAddSalaryRevisionMutation() {
  const shopId = useHrShopId();
  const queryClient = useQueryClient();
  return useMutation<EmployeeResponse, Error, { id: string; body: AddSalaryRevisionRequest }>({
    mutationFn: ({ id, body }) => employeesApi.addSalaryRevision(id, body),
    onSuccess: (saved) => onEmployeeSaved(queryClient, shopId, saved),
  });
}

export function useExitEmployeeMutation() {
  const shopId = useHrShopId();
  const queryClient = useQueryClient();
  return useMutation<EmployeeResponse, Error, { id: string; body: ExitEmployeeRequest }>({
    mutationFn: ({ id, body }) => employeesApi.exit(id, body),
    onSuccess: (saved) => onEmployeeSaved(queryClient, shopId, saved),
  });
}

/**
 * The same exit for a shop whose plan has expired. Only the employee list is fetched again: every
 * other HR query on screen (the header bell) would be refused as plan-expired, so those are only
 * marked stale. The save lasts until the list is fresh, so nobody can be marked twice.
 */
export function useExpiredShopExitMutation() {
  const shopId = useHrShopId();
  const queryClient = useQueryClient();
  return useMutation<EmployeeResponse, Error, { id: string; body: ExitEmployeeRequest }>({
    mutationFn: ({ id, body }) => employeesApi.exit(id, body),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: hrKeys.shop(shopId), refetchType: 'none' });
      return queryClient.invalidateQueries({ queryKey: hrKeys.employees(shopId) });
    },
  });
}

/**
 * "Assign shift" (employee-shifts S2.2): lists, details, registers and the settings' per-shift
 * counts all change, so the whole shop's HR tree refreshes.
 */
export function useChangeShiftsMutation() {
  const shopId = useHrShopId();
  const queryClient = useQueryClient();
  return useMutation<ShiftChangeResponse, Error, ShiftChangeRequest>({
    mutationFn: (body) => employeesApi.changeShifts(body),
    onSuccess: () => void invalidateShop(queryClient, shopId),
  });
}

// ---- attendance ----

/**
 * Attendance writes change registers, history and the get-started guide (`attendanceMarked`);
 * leave balances are not affected by marks.
 * Run F4: they also change draft payroll (paid days, the unmarked list that blocks finalise),
 * so the payroll sub-tree is refreshed too.
 */
function invalidateAttendance(queryClient: QueryClient, shopId: string) {
  return Promise.all([
    queryClient.invalidateQueries({ queryKey: hrKeys.attendance(shopId) }),
    queryClient.invalidateQueries({ queryKey: hrKeys.setupStatus(shopId) }),
    queryClient.invalidateQueries({ queryKey: hrKeys.payroll(shopId) }),
    // A marker may be marking their own day (run F5: My HR shows it).
    queryClient.invalidateQueries({ queryKey: hrKeys.me(shopId) }),
  ]);
}

/** Leave writes change requests, previews, balances and the days shown as Leave. */
function invalidateLeave(queryClient: QueryClient, shopId: string) {
  return Promise.all([
    queryClient.invalidateQueries({ queryKey: hrKeys.leave(shopId) }),
    queryClient.invalidateQueries({ queryKey: hrKeys.attendance(shopId) }),
    // Paid/unpaid leave days feed draft payroll (run F4).
    queryClient.invalidateQueries({ queryKey: hrKeys.payroll(shopId) }),
    // Own requests and balances in My HR (run F5).
    queryClient.invalidateQueries({ queryKey: hrKeys.me(shopId) }),
  ]);
}

/** App punches land all day, so the open register reads again every minute and on focus (R15.1). */
export const DAILY_REGISTER_REFRESH_MS = 60_000;

export function useDailyRegisterQuery(date: string, enabled = true) {
  const shopId = useHrShopId();
  return useQuery({
    queryKey: hrKeys.attendanceDaily(shopId, date),
    queryFn: () => attendanceApi.daily(date),
    enabled: Boolean(shopId) && Boolean(date) && enabled,
    refetchInterval: DAILY_REGISTER_REFRESH_MS,
    // Even inside the app-wide 30 s stale time: the owner often checks right after a punch.
    refetchOnWindowFocus: 'always',
  });
}

export function useMonthRegisterQuery(period: string, employeeId?: string, enabled = true) {
  const shopId = useHrShopId();
  return useQuery({
    queryKey: hrKeys.attendanceMonth(shopId, period, employeeId ?? null),
    queryFn: () => attendanceApi.month(period, employeeId),
    enabled: Boolean(shopId) && Boolean(period) && enabled,
    placeholderData: keepPreviousData,
  });
}

/** MARK_ATTENDANCE only; pass `enabled=false` otherwise (the server answers 403). */
export function useAttendanceHistoryQuery(
  employeeId: string | undefined,
  date: string | undefined,
  enabled = true,
) {
  const shopId = useHrShopId();
  return useQuery({
    queryKey: hrKeys.attendanceHistory(shopId, employeeId ?? '', date ?? ''),
    queryFn: () => attendanceApi.history(employeeId ?? '', date ?? ''),
    enabled: Boolean(shopId) && Boolean(employeeId) && Boolean(date) && enabled,
  });
}

/** VIEW_ATTENDANCE: punches of one employee-day (day drawer). */
export function useAttendancePunchesQuery(
  employeeId: string | undefined,
  date: string | undefined,
  enabled = true,
) {
  const shopId = useHrShopId();
  return useQuery({
    queryKey: hrKeys.attendancePunches(shopId, employeeId ?? '', date ?? ''),
    queryFn: () => attendanceApi.punches(employeeId ?? '', date ?? ''),
    enabled: Boolean(shopId) && Boolean(employeeId) && Boolean(date) && enabled,
  });
}

/**
 * Saves changed rows. More than 500 rows are sent in several calls, one after another, so a
 * failure leaves earlier chunks saved; the caller refetches either way.
 */
export function useSaveAttendanceDaysMutation() {
  const shopId = useHrShopId();
  const queryClient = useQueryClient();
  return useMutation<AttendanceRowResponse[], Error, SaveAttendanceDayRow[]>({
    mutationFn: async (rows) => {
      const saved: AttendanceRowResponse[] = [];
      for (const chunk of chunkRows(rows, MAX_ATTENDANCE_ROWS)) {
        saved.push(...(await attendanceApi.saveDays({ rows: chunk })));
      }
      return saved;
    },
    onSettled: () => void invalidateAttendance(queryClient, shopId),
  });
}

export function useMarkUnmarkedPresentMutation() {
  const shopId = useHrShopId();
  const queryClient = useQueryClient();
  return useMutation<MarkUnmarkedPresentResponse, Error, MarkUnmarkedPresentRequest>({
    mutationFn: (body) => attendanceApi.markUnmarkedPresent(body),
    onSuccess: () => void invalidateAttendance(queryClient, shopId),
  });
}

/**
 * MARK_ATTENDANCE: works out a salary month's app-punch days again by today's rules (sessions,
 * break; R16.2). Hand marks are never changed. 409 for a finalised or closed month.
 */
export function useRederiveAttendanceMutation() {
  const shopId = useHrShopId();
  const queryClient = useQueryClient();
  return useMutation<RederiveAttendanceResponse, Error, string>({
    mutationFn: (period) => attendanceApi.rederive(period),
    onSuccess: () => void invalidateAttendance(queryClient, shopId),
  });
}

// ---- leave ----

export function useLeaveRequestsQuery(params: LeaveRequestListParams, enabled = true) {
  const shopId = useHrShopId();
  return useQuery({
    queryKey: hrKeys.leaveRequests(shopId, params),
    queryFn: () => leaveApi.list(params),
    enabled: Boolean(shopId) && enabled,
    placeholderData: keepPreviousData,
  });
}

/** `params` null = form not complete yet. MARK_ATTENDANCE only. */
export function useLeavePreviewQuery(params: LeavePreviewParams | null, enabled = true) {
  const shopId = useHrShopId();
  return useQuery({
    queryKey: hrKeys.leavePreview(
      shopId,
      params ?? { employeeId: '', leaveTypeId: '', from: '', to: '' },
    ),
    // `enabled` guarantees params here; the fallback only satisfies the type.
    queryFn: () =>
      leaveApi.preview(params ?? { employeeId: '', leaveTypeId: '', from: '', to: '' }),
    enabled: Boolean(shopId) && params != null && enabled,
    retry: false,
  });
}

/** `employeeId` set = that employee only (server filter since run B4). */
export function useLeaveBalancesQuery(
  year: string | null,
  enabled = true,
  employeeId: string | null = null,
) {
  const shopId = useHrShopId();
  return useQuery({
    queryKey: hrKeys.leaveBalances(shopId, year, employeeId),
    queryFn: () =>
      employeeId
        ? leaveApi.balances(year ?? undefined, employeeId)
        : leaveApi.balances(year ?? undefined),
    enabled: Boolean(shopId) && enabled,
  });
}

export function useRecordLeaveMutation() {
  const shopId = useHrShopId();
  const queryClient = useQueryClient();
  return useMutation<LeaveRequestResponse, Error, RecordLeaveRequest>({
    mutationFn: (body) => leaveApi.record(body),
    onSuccess: () => void invalidateLeave(queryClient, shopId),
  });
}

export function useLeaveDecisionMutation() {
  const shopId = useHrShopId();
  const queryClient = useQueryClient();
  return useMutation<
    LeaveRequestResponse,
    Error,
    { id: string; decision: LeaveDecision; note?: string }
  >({
    mutationFn: ({ id, decision, note }) =>
      leaveApi.decide(id, decision, { note: note?.trim() ? note.trim() : null }),
    onSuccess: () => void invalidateLeave(queryClient, shopId),
  });
}

// ---- advances (run F4) ----

/** Advance writes change lists, statements and the automatic recovery in draft payroll. */
function invalidateAdvances(queryClient: QueryClient, shopId: string) {
  return Promise.all([
    queryClient.invalidateQueries({ queryKey: hrKeys.advances(shopId) }),
    queryClient.invalidateQueries({ queryKey: hrKeys.payroll(shopId) }),
  ]);
}

/** `employeeId` null = the shop's newest 500. MANAGE_ADVANCES. */
export function useAdvancesQuery(employeeId: string | null, enabled = true) {
  const shopId = useHrShopId();
  return useQuery({
    queryKey: hrKeys.advanceList(shopId, employeeId),
    queryFn: () => advancesApi.list(employeeId ?? undefined),
    enabled: Boolean(shopId) && enabled,
    placeholderData: keepPreviousData,
  });
}

export function useAdvanceStatementQuery(employeeId: string | null | undefined, enabled = true) {
  const shopId = useHrShopId();
  return useQuery({
    queryKey: hrKeys.advanceStatement(shopId, employeeId ?? ''),
    // `enabled` guarantees an id here; the fallback only satisfies the type.
    queryFn: () => advancesApi.statement(employeeId ?? ''),
    enabled: Boolean(shopId) && Boolean(employeeId) && enabled,
  });
}

export function useRecordAdvanceMutation() {
  const shopId = useHrShopId();
  const queryClient = useQueryClient();
  return useMutation<AdvanceResponse, Error, RecordAdvanceRequest>({
    mutationFn: (body) => advancesApi.record(body),
    onSuccess: () => void invalidateAdvances(queryClient, shopId),
  });
}

export function useCancelAdvanceMutation() {
  const shopId = useHrShopId();
  const queryClient = useQueryClient();
  return useMutation<AdvanceResponse, Error, { id: string; reason: string }>({
    mutationFn: ({ id, reason }) => advancesApi.cancel(id, reason.trim()),
    // A refusal (already recovered, payroll being finalised) may mean the list is stale too.
    onSettled: () => void invalidateAdvances(queryClient, shopId),
  });
}

// ---- payroll (run F4) ----

/**
 * Payroll writes change runs and lines, the month's attendance lock (finalise/reopen) and what
 * is still owed on advances (recoveries count once a run is finalised).
 */
function invalidatePayroll(queryClient: QueryClient, shopId: string) {
  return Promise.all([
    queryClient.invalidateQueries({ queryKey: hrKeys.payroll(shopId) }),
    queryClient.invalidateQueries({ queryKey: hrKeys.attendance(shopId) }),
    queryClient.invalidateQueries({ queryKey: hrKeys.advances(shopId) }),
    // Finalise/reopen add or remove payslips; payments change their status (run F5).
    queryClient.invalidateQueries({ queryKey: hrKeys.me(shopId) }),
  ]);
}

/** Put the run the server sent back (with lines) in the cache, then refresh around it. */
function onRunSaved(queryClient: QueryClient, shopId: string, run: PayrollRunResponse) {
  queryClient.setQueryData(hrKeys.payrollRun(shopId, run.id), run);
  void invalidatePayroll(queryClient, shopId);
}

/** RUN_PAYROLL or RECORD_PAYMENTS. */
export function usePayrollRunsQuery(enabled = true) {
  const shopId = useHrShopId();
  return useQuery({
    queryKey: hrKeys.payrollRuns(shopId),
    queryFn: () => payrollApi.list(),
    enabled: Boolean(shopId) && enabled,
  });
}

export function usePayrollRunQuery(runId: string | undefined, enabled = true) {
  const shopId = useHrShopId();
  return useQuery({
    queryKey: hrKeys.payrollRun(shopId, runId ?? ''),
    // `enabled` guarantees an id here; the fallback only satisfies the type.
    queryFn: () => payrollApi.get(runId ?? ''),
    enabled: Boolean(shopId) && Boolean(runId) && enabled,
  });
}

/** Read on demand before finalising; `enabled` false keeps it from loading with the page. */
export function usePayrollUnmarkedQuery(runId: string | undefined, enabled = true) {
  const shopId = useHrShopId();
  return useQuery({
    queryKey: hrKeys.payrollUnmarked(shopId, runId ?? ''),
    queryFn: () => payrollApi.unmarked(runId ?? ''),
    enabled: Boolean(shopId) && Boolean(runId) && enabled,
  });
}

/** Imperative unmarked read (always fresh) for the finalise flow. */
export function useFetchPayrollUnmarked() {
  const shopId = useHrShopId();
  const queryClient = useQueryClient();
  return (runId: string) =>
    queryClient.fetchQuery({
      queryKey: hrKeys.payrollUnmarked(shopId, runId),
      queryFn: () => payrollApi.unmarked(runId),
      staleTime: 0,
    });
}

/** POST answers the month's existing run when there is one (one run per month). */
export function useCreatePayrollRunMutation() {
  const shopId = useHrShopId();
  const queryClient = useQueryClient();
  return useMutation<PayrollRunResponse, Error, string>({
    mutationFn: (period) => payrollApi.create(period),
    onSuccess: (run) => onRunSaved(queryClient, shopId, run),
  });
}

export function useRecalculatePayrollMutation() {
  const shopId = useHrShopId();
  const queryClient = useQueryClient();
  return useMutation<PayrollRunResponse, Error, string>({
    mutationFn: (runId) => payrollApi.recalculate(runId),
    onSuccess: (run) => onRunSaved(queryClient, shopId, run),
  });
}

export function useSavePayrollAdjustmentsMutation() {
  const shopId = useHrShopId();
  const queryClient = useQueryClient();
  return useMutation<
    PayrollLineResponse,
    Error,
    { runId: string; lineId: string; body: SavePayrollAdjustmentsRequest }
  >({
    mutationFn: ({ runId, lineId, body }) => payrollApi.saveAdjustments(runId, lineId, body),
    onSuccess: (line) => {
      // Swap the saved line in at once; the run totals arrive with the refetch below.
      queryClient.setQueryData<PayrollRunResponse>(hrKeys.payrollRun(shopId, line.runId), (run) =>
        run ? { ...run, lines: (run.lines ?? []).map((l) => (l.id === line.id ? line : l)) } : run,
      );
      void invalidatePayroll(queryClient, shopId);
    },
  });
}

export function useFinalisePayrollMutation() {
  const shopId = useHrShopId();
  const queryClient = useQueryClient();
  return useMutation<PayrollRunResponse, Error, string>({
    mutationFn: (runId) => payrollApi.finalise(runId),
    onSuccess: (run) => queryClient.setQueryData(hrKeys.payrollRun(shopId, run.id), run),
    // Refetch on failure as well: a 409 "changed while finalising" puts the run back to draft
    // with a new revision, and the page must show that state, not the stale one.
    onSettled: () => void invalidatePayroll(queryClient, shopId),
  });
}

export function useReopenPayrollMutation() {
  const shopId = useHrShopId();
  const queryClient = useQueryClient();
  return useMutation<PayrollRunResponse, Error, { runId: string; reason: string }>({
    mutationFn: ({ runId, reason }) => payrollApi.reopen(runId, reason.trim()),
    onSuccess: (run) => queryClient.setQueryData(hrKeys.payrollRun(shopId, run.id), run),
    onSettled: () => void invalidatePayroll(queryClient, shopId),
  });
}

// ---- payments and payslips (run F5) ----

/**
 * One payment call. The page loops it for "Pay everyone" (`payEveryoneInChunks`), so this does
 * not refresh by itself; call `useRefreshPayroll` once the loop ends.
 */
export function useRecordSalaryPaymentsMutation() {
  return useMutation<
    SalaryPaymentsResponse,
    Error,
    { runId: string; body: RecordSalaryPaymentsRequest }
  >({
    mutationFn: ({ runId, body }) => payrollApi.pay(runId, body),
  });
}

/** Refresh payroll (and what depends on payments) after a payment loop, success or not. */
export function useRefreshPayroll() {
  const shopId = useHrShopId();
  const queryClient = useQueryClient();
  return useCallback(() => invalidatePayroll(queryClient, shopId), [queryClient, shopId]);
}

export function useUndoSalaryPaymentMutation() {
  const shopId = useHrShopId();
  const queryClient = useQueryClient();
  return useMutation<
    PayrollLineResponse,
    Error,
    { runId: string; lineId: string; reason?: string | null }
  >({
    mutationFn: ({ runId, lineId, reason }) =>
      payrollApi.undoPayment(runId, lineId, reason?.trim() ? reason.trim() : null),
    onSuccess: (line) => {
      // Show the line as pending at once; the refetch below brings everything else.
      queryClient.setQueryData<PayrollRunResponse>(hrKeys.payrollRun(shopId, line.runId), (run) =>
        run ? { ...run, lines: (run.lines ?? []).map((l) => (l.id === line.id ? line : l)) } : run,
      );
    },
    // A refusal ("being paid by someone else") may mean the cached line is stale too.
    onSettled: () => void invalidatePayroll(queryClient, shopId),
  });
}

/** Queues payslip emails, ≤ 300 lines per call, one call after another. */
export function useEmailPayslipsMutation() {
  return useMutation<EmailPayslipsResponse, Error, { runId: string; lineIds: string[] }>({
    mutationFn: async ({ runId, lineIds }) => {
      const total: EmailPayslipsResponse = { queued: 0, skippedNoEmail: [] };
      for (let i = 0; i < lineIds.length; i += MAX_PAYSLIP_EMAIL_LINES) {
        const res = await payrollApi.emailPayslips(runId, {
          lineIds: lineIds.slice(i, i + MAX_PAYSLIP_EMAIL_LINES),
        });
        total.queued += res.queued ?? 0;
        total.skippedNoEmail.push(...(res.skippedNoEmail ?? []));
      }
      return total;
    },
  });
}

// ---- self-service: My HR (run F5) ----

/** Own data only; `enabled` should follow `useHrAccess().employeeId` (404 when not linked). */
export function useMyProfileQuery(enabled = true) {
  const shopId = useHrShopId();
  return useQuery({
    queryKey: hrKeys.meProfile(shopId),
    queryFn: () => meApi.profile(),
    enabled: Boolean(shopId) && enabled,
  });
}

export function useMyAttendanceQuery(period: string, enabled = true) {
  const shopId = useHrShopId();
  return useQuery({
    queryKey: hrKeys.meAttendance(shopId, period),
    queryFn: () => meApi.attendance(period),
    enabled: Boolean(shopId) && Boolean(period) && enabled,
    placeholderData: keepPreviousData,
  });
}

export function useMyLeaveQuery(year: string | null, enabled = true) {
  const shopId = useHrShopId();
  return useQuery({
    queryKey: hrKeys.meLeave(shopId, year),
    queryFn: () => meApi.leave(year ?? undefined),
    enabled: Boolean(shopId) && enabled,
  });
}

/** `params` null = form not complete yet. */
export function useMyLeavePreviewQuery(params: MyLeavePreviewParams | null, enabled = true) {
  const shopId = useHrShopId();
  const empty: MyLeavePreviewParams = { leaveTypeId: '', from: '', to: '' };
  return useQuery({
    queryKey: hrKeys.meLeavePreview(shopId, params ?? empty),
    // `enabled` guarantees params here; the fallback only satisfies the type.
    queryFn: () => meApi.previewLeave(params ?? empty),
    enabled: Boolean(shopId) && params != null && enabled,
    retry: false,
  });
}

export function useMyPayslipsQuery(enabled = true) {
  const shopId = useHrShopId();
  return useQuery({
    queryKey: hrKeys.mePayslips(shopId),
    queryFn: () => meApi.payslips(),
    enabled: Boolean(shopId) && enabled,
  });
}

/** Own leave writes change My HR and the staff leave screens (an approver may be looking). */
function invalidateMyLeave(queryClient: QueryClient, shopId: string) {
  return Promise.all([
    queryClient.invalidateQueries({ queryKey: hrKeys.me(shopId) }),
    queryClient.invalidateQueries({ queryKey: hrKeys.leave(shopId) }),
    queryClient.invalidateQueries({ queryKey: hrKeys.attendance(shopId) }),
  ]);
}

export function useRequestLeaveMutation() {
  const shopId = useHrShopId();
  const queryClient = useQueryClient();
  return useMutation<LeaveRequestResponse, Error, RequestLeaveRequest>({
    mutationFn: (body) => meApi.requestLeave(body),
    onSuccess: () => void invalidateMyLeave(queryClient, shopId),
  });
}

export function useCancelMyLeaveMutation() {
  const shopId = useHrShopId();
  const queryClient = useQueryClient();
  return useMutation<LeaveRequestResponse, Error, string>({
    mutationFn: (id) => meApi.cancelLeave(id),
    onSettled: () => void invalidateMyLeave(queryClient, shopId),
  });
}

/** Take back an own request to cancel approved leave; the leave stays approved. */
export function useWithdrawMyLeaveCancelMutation() {
  const shopId = useHrShopId();
  const queryClient = useQueryClient();
  return useMutation<LeaveRequestResponse, Error, string>({
    mutationFn: (id) => meApi.withdrawLeaveCancel(id),
    onSettled: () => void invalidateMyLeave(queryClient, shopId),
  });
}

// ---- Attendance app pairing and health (HR-module spec) ----

/**
 * A pairing change touches more than the pairing card: the employee list and detail
 * (`appPaired`), the settings count (`pairedEmployeeCount`), register rows (`markReasonRequired`,
 * `noPunchYet`) and My HR. Seed the card with the server's answer, then refresh the shop's tree.
 */
function onPairingChanged(
  queryClient: QueryClient,
  shopId: string,
  employeeId: string,
  state: PairingStateResponse,
) {
  queryClient.setQueryData(hrKeys.pairing(shopId, employeeId), state);
  void invalidateShop(queryClient, shopId);
}

/** ADD_EDIT_EMPLOYEES: the Attendance app section of an employee's page (R2.1–R2.2). */
export function usePairingQuery(employeeId: string | undefined, enabled = true) {
  const shopId = useHrShopId();
  return useQuery({
    queryKey: hrKeys.pairing(shopId, employeeId ?? ''),
    // `enabled` guarantees an id here; the fallback only satisfies the type.
    queryFn: () => pairingApi.state(employeeId ?? ''),
    enabled: Boolean(shopId) && Boolean(employeeId) && enabled,
  });
}

/**
 * "Pair a phone" / "Replace the old phone?": a fresh code (R2.3, R2.10). The old phone stays paired
 * until the new pairing completes, so only the card's pending-code state is refreshed here; the
 * card polls or refetches to learn when the phone has paired.
 */
export function useCreatePairingCodeMutation() {
  const shopId = useHrShopId();
  const queryClient = useQueryClient();
  return useMutation<PairingCodeResponse, Error, string>({
    mutationFn: (employeeId) => pairingApi.createCode(employeeId),
    onSuccess: (_code, employeeId) => {
      void queryClient.invalidateQueries({ queryKey: hrKeys.pairing(shopId, employeeId) });
    },
  });
}

/** "Unpair phone" (R2.12, R3.1). */
export function useUnpairMutation() {
  const shopId = useHrShopId();
  const queryClient = useQueryClient();
  return useMutation<PairingStateResponse, Error, string>({
    mutationFn: (employeeId) => pairingApi.unpair(employeeId),
    onSuccess: (state, employeeId) => onPairingChanged(queryClient, shopId, employeeId, state),
  });
}

/** Own pairing on My HR (R2.13); `enabled` should follow `useHrAccess().employeeId`. */
export function useMyPairingQuery(enabled = true) {
  const shopId = useHrShopId();
  return useQuery({
    queryKey: hrKeys.mePairing(shopId),
    queryFn: () => pairingApi.myState(),
    enabled: Boolean(shopId) && enabled,
  });
}

/** A code for the caller's own phone (R2.13). */
export function useCreateMyPairingCodeMutation() {
  const shopId = useHrShopId();
  const queryClient = useQueryClient();
  return useMutation<PairingCodeResponse, Error, void>({
    mutationFn: () => pairingApi.createMyCode(),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: hrKeys.mePairing(shopId) });
    },
  });
}

/**
 * VIEW_ATTENDANCE: open signature-failure alerts for the HR landing banner (R10.5). Re-read every
 * 5 minutes while the page is open, the same cadence the server recalculates at (R10.4).
 */
export function useAppHealthQuery(enabled = true) {
  const shopId = useHrShopId();
  return useQuery({
    queryKey: hrKeys.appHealth(shopId),
    queryFn: () => pairingApi.health(),
    enabled: Boolean(shopId) && enabled,
    refetchInterval: APP_HEALTH_POLL_MS,
    staleTime: APP_HEALTH_POLL_MS,
  });
}

/** The latest consent text for the privacy note (R9.14). Changes only with a release. */
export function useConsentLatestQuery(enabled = true) {
  const shopId = useHrShopId();
  return useQuery({
    queryKey: hrKeys.consentLatest(shopId),
    queryFn: () => pairingApi.consentLatest(),
    enabled: Boolean(shopId) && enabled,
    staleTime: Infinity,
  });
}

// ---- worker join requests (worker-app spec) ----

/**
 * A decision changes the inbox (the row moves tab, `pendingCount` drops) and the employees tree
 * (approval creates an employee or links one; "Request profile details" stamps one). Run on
 * `onSettled`: a refusal (8038–8040, "already handled") means another approver got there first and
 * the cached list is stale too.
 */
function invalidateJoinRequests(queryClient: QueryClient, shopId: string) {
  return Promise.all([
    queryClient.invalidateQueries({ queryKey: hrKeys.joinRequests(shopId) }),
    queryClient.invalidateQueries({ queryKey: hrKeys.employees(shopId) }),
    // Approval adds a member and an employee: the get-started counts move.
    queryClient.invalidateQueries({ queryKey: hrKeys.setupStatus(shopId) }),
  ]);
}

/**
 * ADD_EDIT_EMPLOYEES: one page of the Join requests tab (R4.1–R4.2). Pass `enabled=false` without
 * the permission (the server answers 403). Re-read every 60 s while mounted so the tab count
 * (`pendingCount`) keeps pace with the bell; `keepPreviousData` keeps the table in place while a
 * new page or status loads.
 */
export function useJoinRequestsQuery(params: JoinRequestListParams, enabled = true) {
  const shopId = useHrShopId();
  return useQuery({
    queryKey: hrKeys.joinRequestList(shopId, params),
    queryFn: () => joinRequestsApi.list(params),
    enabled: Boolean(shopId) && enabled,
    placeholderData: keepPreviousData,
    refetchInterval: JOIN_REQUESTS_POLL_MS,
    refetchIntervalInBackground: false,
  });
}

/** ADD_EDIT_EMPLOYEES: one request with its possible match, for the detail drawer (R4.3). */
export function useJoinRequestQuery(id: string | undefined, enabled = true) {
  const shopId = useHrShopId();
  return useQuery({
    queryKey: hrKeys.joinRequest(shopId, id ?? ''),
    // `enabled` guarantees an id here; the fallback only satisfies the type.
    queryFn: () => joinRequestsApi.detail(id ?? ''),
    enabled: Boolean(shopId) && Boolean(id) && enabled,
  });
}

/** Approve one request: `CREATE` a new employee, or `LINK` to `employeeId` (R4.4–R4.5, R4.8). */
export function useApproveJoinRequestMutation() {
  const shopId = useHrShopId();
  const queryClient = useQueryClient();
  return useMutation<JoinRequestDecision, Error, { id: string; body: ApproveJoinRequestRequest }>({
    mutationFn: ({ id, body }) => joinRequestsApi.approve(id, body),
    onSettled: () => void invalidateJoinRequests(queryClient, shopId),
  });
}

/** Reject one request; the reason is trimmed and a blank one is sent as none (R4.7). */
export function useRejectJoinRequestMutation() {
  const shopId = useHrShopId();
  const queryClient = useQueryClient();
  return useMutation<JoinRequestDecision, Error, { id: string; reason?: string | null }>({
    mutationFn: ({ id, reason }) =>
      joinRequestsApi.reject(id, { reason: normaliseRejectReason(reason) }),
    onSettled: () => void invalidateJoinRequests(queryClient, shopId),
  });
}

/**
 * "Approve selected" / "Reject selected" (R4.6): one call for ≤ 50 ids. The answer partitions the
 * selection into `approved`, `skipped` (possible match, still Pending) and `failed`; the tab shows
 * "Approved 6. 2 need your review" from it.
 */
export function useBulkJoinRequestsMutation() {
  const shopId = useHrShopId();
  const queryClient = useQueryClient();
  return useMutation<
    BulkJoinResult,
    Error,
    { decision: 'approve' | 'reject'; ids: string[]; reason?: string | null }
  >({
    mutationFn: ({ decision, ids, reason }) =>
      decision === 'approve'
        ? joinRequestsApi.bulkApprove(ids)
        : joinRequestsApi.bulkReject(ids, normaliseRejectReason(reason)),
    onSettled: () => void invalidateJoinRequests(queryClient, shopId),
  });
}

/** "Request profile details" on an employee's page (R8.7); seeds the detail with the stamp. */
export function useRequestProfileMutation() {
  const shopId = useHrShopId();
  const queryClient = useQueryClient();
  return useMutation<EmployeeResponse, Error, string>({
    mutationFn: (employeeId) => joinRequestsApi.requestProfile(employeeId),
    onSuccess: (saved) => onEmployeeSaved(queryClient, shopId, saved),
  });
}

// ---- profile change requests (team-app-fixes R10) ----

/**
 * ADD_EDIT_EMPLOYEES: workers' name/phone changes in one status (at most 100, newest first). Pass
 * `enabled=false` without the permission. Re-read on the same 60 s beat as join requests and when
 * the HR signal says a notification arrived, so the tab count keeps pace with the bell.
 */
export function useProfileChangesQuery(status: ProfileChangeStatus, enabled = true) {
  const shopId = useHrShopId();
  const queryClient = useQueryClient();
  useEffect(() => {
    if (!shopId || !enabled) return undefined;
    return onServerSignal('HR_NOTIFICATIONS_CHANGED', () => {
      void queryClient.invalidateQueries({ queryKey: hrKeys.profileChanges(shopId) });
    });
  }, [shopId, enabled, queryClient]);
  return useQuery({
    queryKey: hrKeys.profileChangeList(shopId, status),
    queryFn: () => profileChangesApi.list(status),
    enabled: Boolean(shopId) && enabled,
    placeholderData: keepPreviousData,
    refetchInterval: JOIN_REQUESTS_POLL_MS,
    refetchIntervalInBackground: false,
  });
}

/**
 * Approve (login and employee change together) or reject one request. The new name shows on
 * employee, register and payroll screens, so the shop's HR cache refreshes, on `onSettled`: a 409
 * means the worker sent newer values or another approver decided, so the list is stale too.
 */
export function useDecideProfileChangeMutation() {
  const shopId = useHrShopId();
  const queryClient = useQueryClient();
  return useMutation<
    ProfileChangeRequestResponse,
    Error,
    { id: string; decision: 'approve' | 'reject'; note?: string | null }
  >({
    mutationFn: ({ id, decision, note }) =>
      profileChangesApi.decide(id, decision, { note: note?.trim() ? note.trim() : null }),
    onSettled: () => void invalidateShop(queryClient, shopId),
  });
}

// ---- attendance requests (team-app-requests-notices R2.3) ----

/** MARK_ATTENDANCE: one page of requests; refetched live when a new one raises the HR signal. */
export function useAttendanceRequestsQuery(params: AttendanceRequestListParams, enabled = true) {
  const shopId = useHrShopId();
  const queryClient = useQueryClient();
  useEffect(() => {
    if (!shopId || !enabled) return undefined;
    return onServerSignal('HR_NOTIFICATIONS_CHANGED', () => {
      void queryClient.invalidateQueries({ queryKey: hrKeys.attendanceRequests(shopId) });
    });
  }, [shopId, enabled, queryClient]);
  return useQuery({
    queryKey: hrKeys.attendanceRequestList(shopId, params),
    queryFn: () => attendanceApi.requests(params),
    enabled: Boolean(shopId) && enabled,
    placeholderData: keepPreviousData,
  });
}

/** Approve or reject; an approval changes the register, so the whole shop's HR cache refreshes. */
export function useDecideAttendanceRequestMutation() {
  const shopId = useHrShopId();
  const queryClient = useQueryClient();
  return useMutation<
    AttendanceRequestResponse,
    Error,
    { id: string; decision: 'approve' | 'reject'; body: DecideAttendanceRequestRequest }
  >({
    mutationFn: ({ id, decision, body }) => attendanceApi.decideRequest(id, decision, body),
    onSettled: () => void invalidateShop(queryClient, shopId),
  });
}

// ---- notices (team-app-requests-notices R3, SEND_NOTICES) ----

/**
 * Sent notices with read counts. A worker opening a notice changes a count, and the HR signal
 * covers new rows only, so the list also refetches when the tab gets focus again.
 */
export function useNoticesQuery(params: NoticeListParams, enabled = true) {
  const shopId = useHrShopId();
  return useQuery({
    queryKey: hrKeys.noticeList(shopId, params),
    queryFn: () => noticesApi.list(params),
    enabled: Boolean(shopId) && enabled,
    placeholderData: keepPreviousData,
    refetchOnWindowFocus: true,
  });
}

/** One notice with who it went to and who read it; `id` null = nothing open. */
export function useNoticeQuery(id: string | null) {
  const shopId = useHrShopId();
  return useQuery({
    queryKey: hrKeys.notice(shopId, id ?? ''),
    queryFn: () => noticesApi.get(id ?? ''),
    enabled: Boolean(shopId) && Boolean(id),
  });
}

/** Who a notice can go to (the composer's employee list). */
export function useNoticeRecipientsQuery(enabled: boolean) {
  const shopId = useHrShopId();
  return useQuery({
    queryKey: hrKeys.noticeRecipients(shopId),
    queryFn: () => noticesApi.recipients(),
    enabled: Boolean(shopId) && enabled,
  });
}

export function useSendNoticeMutation() {
  const shopId = useHrShopId();
  const queryClient = useQueryClient();
  return useMutation<NoticeResponse, Error, CreateNoticeRequest>({
    mutationFn: (body) => noticesApi.send(body),
    onSettled: () => void queryClient.invalidateQueries({ queryKey: hrKeys.notices(shopId) }),
  });
}

export function useWithdrawNoticeMutation() {
  const shopId = useHrShopId();
  const queryClient = useQueryClient();
  return useMutation<NoticeResponse, Error, string>({
    mutationFn: (id) => noticesApi.withdraw(id),
    onSettled: () => void queryClient.invalidateQueries({ queryKey: hrKeys.notices(shopId) }),
  });
}

// ---- notifications inbox (run F5) ----

/**
 * New rows arrive live: the server's `HR_NOTIFICATIONS_CHANGED` signal on the shop stream makes
 * the inbox fetch at once. The poll (while a tab is visible) and the fetch on window focus are the
 * fallback for a dropped stream or a second backend instance, so they can be slow.
 */
export const HR_INBOX_POLL_MS = 5 * 60_000;
/** Rows kept on screen; older ones drop off (the server keeps them 90 days). */
const HR_INBOX_KEEP = 50;

/** What the inbox query holds: every row seen so far, newest first, and the cursor to poll from. */
export interface HrInboxData {
  items: HrNotificationResponse[];
  cursor: string | null;
}

function byNewest(a: HrNotificationResponse, b: HrNotificationResponse) {
  return a.createdAt < b.createdAt ? 1 : a.createdAt > b.createdAt ? -1 : 0;
}

/**
 * The HR inbox. Each poll asks only for rows newer than the cursor the last poll returned, and
 * merges them into what is already cached (keyed by shop, so the cursor survives page changes). The server delivers bursts of more than 20 rows over the next polls.
 */
export function useHrInbox(enabled = true) {
  const shopId = useHrShopId();
  const queryClient = useQueryClient();
  const key = useMemo(() => hrKeys.notifications(shopId), [shopId]);

  const query = useQuery<HrInboxData>({
    queryKey: key,
    queryFn: async () => {
      const previous = queryClient.getQueryData<HrInboxData>(key);
      const res = await meApi.notifications(previous?.cursor ?? null);
      const merged = new Map((previous?.items ?? []).map((n) => [n.id, n]));
      for (const n of res.items ?? []) merged.set(n.id, n);
      return {
        items: [...merged.values()].sort(byNewest).slice(0, HR_INBOX_KEEP),
        // Keep the old cursor when the server sends none (nothing new and no `since` yet).
        cursor: res.cursor ?? previous?.cursor ?? null,
      };
    },
    enabled: Boolean(shopId) && enabled,
    refetchInterval: HR_INBOX_POLL_MS,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: true,
    // Never treat the inbox as fresh, so focus always polls; polls are cheap (one indexed read).
    staleTime: 0,
    // Keep the cursor while the user moves between HR pages.
    gcTime: 30 * 60_000,
  });

  // Live: fetch as soon as the server says a row was added for this shop.
  useEffect(() => {
    if (!shopId || !enabled) return undefined;
    return onServerSignal('HR_NOTIFICATIONS_CHANGED', () => {
      void queryClient.invalidateQueries({ queryKey: key });
    });
  }, [shopId, enabled, queryClient, key]);

  const setRead = useCallback(
    (ids: 'all' | string) =>
      queryClient.setQueryData<HrInboxData>(key, (data) =>
        data
          ? {
              ...data,
              items: data.items.map((n) =>
                ids === 'all' || n.id === ids ? { ...n, read: true } : n,
              ),
            }
          : data,
      ),
    [queryClient, key],
  );

  const markRead = useMutation<void, Error, string>({
    mutationFn: (id) => meApi.markNotificationRead(id),
    onSuccess: (_void, id) => setRead(id),
  });
  const markAllRead = useMutation<number, Error, void>({
    mutationFn: () => meApi.markAllNotificationsRead(),
    onSuccess: () => setRead('all'),
  });

  const items = query.data?.items ?? [];
  return {
    items,
    unread: items.filter((n) => !n.read).length,
    error: query.error,
    markRead,
    markAllRead,
  };
}

// ---- file downloads (run F5) ----

export interface HrDownloadState {
  /** Id of the download running now, or null. */
  pending: string | null;
  /** Runs `job` under `id`; a failure shows the server's message as an error toast. */
  run: (id: string, job: () => Promise<void>) => Promise<void>;
}

/**
 * Tracks file downloads for a screen: one at a time, with the server's message on failure. The
 * heavy ones (registers, exports) may answer 503 "busy, try again" under load; the screen shows
 * that message as an error toast rather than retrying by itself.
 */
export function useHrDownload(): HrDownloadState {
  const [pending, setPending] = useState<string | null>(null);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const run = useCallback(async (id: string, job: () => Promise<void>) => {
    setPending(id);
    try {
      await job();
    } catch (err) {
      useNotify.error(
        err instanceof Error && err.message ? err.message : 'Could not download the file',
      );
    } finally {
      if (mounted.current) setPending(null);
    }
  }, []);

  return { pending, run };
}
