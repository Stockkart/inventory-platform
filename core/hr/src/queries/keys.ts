import { createQueryKeyFactory } from '@inventory-platform/query';
import type {
  AttendanceRequestListParams,
  EmployeeListParams,
  JoinRequestListParams,
  LeavePreviewParams,
  LeaveRequestListParams,
  MyLeavePreviewParams,
  NoticeListParams,
  PayslipTemplate,
  ProfileChangeStatus,
} from '@inventory-platform/hr/types';

/**
 * HR query keys. Task 13.2 adds the key factory; every key must start with
 * `['hr', shopId, ...]` so cached data never leaks between shops.
 */
const base = createQueryKeyFactory('hr');

/** Everything HR for one shop; mutations invalidate this sub-tree. */
const shop = (shopId: string) => [...base.all, shopId] as const;
const employees = (shopId: string) => [...shop(shopId), 'employees'] as const;
/** Daily/month registers and day history; attendance and leave writes invalidate this. */
const attendance = (shopId: string) => [...shop(shopId), 'attendance'] as const;
/** Leave lists, previews and balances; leave writes invalidate this. */
const leave = (shopId: string) => [...shop(shopId), 'leave'] as const;
/** Advance lists and statements; advance and payroll writes invalidate this. */
const advances = (shopId: string) => [...shop(shopId), 'advances'] as const;
/** Payroll runs, lines and unmarked lists; payroll, advance and attendance writes invalidate it. */
const payroll = (shopId: string) => [...shop(shopId), 'payroll'] as const;
/**
 * Self-service (run F5): own profile, attendance, leave and payslips. Own leave writes refresh it;
 * staff attendance, leave and payroll writes do too (they change what My HR shows).
 */
const me = (shopId: string) => [...shop(shopId), 'me'] as const;
/**
 * Worker join requests (worker-app R4): the inbox pages and details. Its own sub-tree, outside
 * `employees`: a decision refreshes both (approval creates or links an employee), but the inbox
 * polls on its own and an employee edit never changes a request.
 */
const joinRequests = (shopId: string) => [...shop(shopId), 'join-requests'] as const;
/** Workers' name/phone changes waiting for approval; a decision refreshes these and `employees`. */
const profileChanges = (shopId: string) => [...shop(shopId), 'profile-changes'] as const;
const attendanceRequests = (shopId: string) => [...shop(shopId), 'attendance-requests'] as const;
const notices = (shopId: string) => [...shop(shopId), 'notices'] as const;

export const hrKeys = {
  ...base,
  shop,
  settings: (shopId: string) => [...shop(shopId), 'settings'] as const,
  /** The payslip preview of an unsaved template (payslip-template T4). */
  payslipPreview: (shopId: string, template: PayslipTemplate | null) =>
    [...shop(shopId), 'payslip-preview', template] as const,
  setupStatus: (shopId: string) => [...shop(shopId), 'setup-status'] as const,
  rolePermissions: (shopId: string) => [...shop(shopId), 'role-permissions'] as const,
  holidays: (shopId: string, year: number) => [...shop(shopId), 'holidays', year] as const,
  leaveTypes: (shopId: string) => [...shop(shopId), 'leave-types'] as const,
  employees,
  employeeList: (shopId: string, params: EmployeeListParams) =>
    [...employees(shopId), 'list', params] as const,
  employee: (shopId: string, id: string) => [...employees(shopId), 'detail', id] as const,
  designations: (shopId: string) => [...employees(shopId), 'designations'] as const,
  /** Every employee (all pages) for pickers; nested so employee writes refresh it. */
  employeeOptions: (shopId: string) => [...employees(shopId), 'options'] as const,
  linkableLogins: (shopId: string) => [...shop(shopId), 'linkable-logins'] as const,
  /**
   * One employee's Attendance app pairing state (design: `['hr', shopId, 'pairing', employeeId]`).
   * Its own sub-tree, not under `employees`: pairing changes refresh the whole shop anyway (the
   * employee list, settings count and register rows all carry pairing-derived fields).
   */
  pairing: (shopId: string, employeeId: string) =>
    [...shop(shopId), 'pairing', employeeId] as const,
  /** Open signature-failure alerts for the HR landing banner (R10.5), polled every 5 minutes. */
  appHealth: (shopId: string) => [...shop(shopId), 'app-health'] as const,
  /** The latest consent text, read for the privacy note (R9.14); carries no shop data. */
  consentLatest: (shopId: string) => [...shop(shopId), 'consent-latest'] as const,
  attendance,
  attendanceDaily: (shopId: string, date: string) =>
    [...attendance(shopId), 'daily', date] as const,
  /** `employeeId` null = every employee (register); an id = one employee's calendar. */
  attendanceMonth: (shopId: string, period: string, employeeId: string | null = null) =>
    [...attendance(shopId), 'month', period, employeeId] as const,
  attendanceHistory: (shopId: string, employeeId: string, date: string) =>
    [...attendance(shopId), 'history', employeeId, date] as const,
  attendancePunches: (shopId: string, employeeId: string, date: string) =>
    [...attendance(shopId), 'punches', employeeId, date] as const,
  leave,
  leaveRequests: (shopId: string, params: LeaveRequestListParams) =>
    [...leave(shopId), 'requests', params] as const,
  leavePreview: (shopId: string, params: LeavePreviewParams) =>
    [...leave(shopId), 'preview', params] as const,
  /** `year` null = the current leave year; `employeeId` null = every employee. */
  leaveBalances: (shopId: string, year: string | null = null, employeeId: string | null = null) =>
    [...leave(shopId), 'balances', year, employeeId] as const,
  advances,
  /** `employeeId` null = the shop's newest 500. */
  advanceList: (shopId: string, employeeId: string | null = null) =>
    [...advances(shopId), 'list', employeeId] as const,
  advanceStatement: (shopId: string, employeeId: string) =>
    [...advances(shopId), 'statement', employeeId] as const,
  payroll,
  payrollRuns: (shopId: string) => [...payroll(shopId), 'runs'] as const,
  payrollRun: (shopId: string, runId: string) => [...payroll(shopId), 'run', runId] as const,
  payrollUnmarked: (shopId: string, runId: string) =>
    [...payroll(shopId), 'unmarked', runId] as const,
  me,
  meProfile: (shopId: string) => [...me(shopId), 'profile'] as const,
  meAttendance: (shopId: string, period: string) => [...me(shopId), 'attendance', period] as const,
  /** `year` null = the current leave year. */
  meLeave: (shopId: string, year: string | null = null) => [...me(shopId), 'leave', year] as const,
  meLeavePreview: (shopId: string, params: MyLeavePreviewParams) =>
    [...me(shopId), 'leave-preview', params] as const,
  mePayslips: (shopId: string) => [...me(shopId), 'payslips'] as const,
  /** Check-in status only; the phone's location is never part of a key. */
  /** The linked employee's own pairing state (R2.13). */
  mePairing: (shopId: string) => [...me(shopId), 'pairing'] as const,
  /**
   * The inbox (items gathered so far + cursor). Outside the `me` sub-tree on purpose: writes
   * refresh `me`, but the inbox only moves forward by its own polls.
   */
  notifications: (shopId: string) => [...shop(shopId), 'notifications'] as const,
  joinRequests,
  attendanceRequests,
  attendanceRequestList: (shopId: string, params: AttendanceRequestListParams) =>
    [...attendanceRequests(shopId), 'list', params] as const,
  notices,
  noticeList: (shopId: string, params: NoticeListParams) =>
    [...notices(shopId), 'list', params] as const,
  notice: (shopId: string, id: string) => [...notices(shopId), 'detail', id] as const,
  noticeRecipients: (shopId: string) => [...notices(shopId), 'recipients'] as const,
  /** One page of one status (`['hr', shopId, 'join-requests', 'list', params]`). */
  joinRequestList: (shopId: string, params: JoinRequestListParams) =>
    [...joinRequests(shopId), 'list', params] as const,
  /** One request with its possible match (`['hr', shopId, 'join-requests', 'detail', id]`). */
  joinRequest: (shopId: string, id: string) => [...joinRequests(shopId), 'detail', id] as const,
  profileChanges,
  /** One status (`['hr', shopId, 'profile-changes', 'list', status]`). */
  profileChangeList: (shopId: string, status: ProfileChangeStatus) =>
    [...profileChanges(shopId), 'list', status] as const,
};

export const HR_MODULE_VERSION = '0.1.0';
