/**
 * HR settings, holidays, leave types, role grid and setup status — mirrors the backend DTOs in
 * `com.inventory.hr.rest.dto` (TS type named after the Java class). Dates are `yyyy-MM-dd`,
 * months `YYYY-MM`, times `HH:mm`; `BigDecimal` arrives as a JSON number.
 */
import type { SalaryStructure } from './employee.types';

/** States whose professional tax slabs are built in (backend `ProfessionalTaxState`). */
export type ProfessionalTaxState = 'KARNATAKA' | 'MAHARASHTRA';

/** `StatutorySettings`: PF, ESI and professional tax switches of the shop. */
export interface StatutorySettings {
  pfEnabled?: boolean | null;
  esiEnabled?: boolean | null;
  ptEnabled?: boolean | null;
  /** Needed when `ptEnabled`. */
  ptState?: ProfessionalTaxState | null;
}
import type { HrPermission } from '@inventory-platform/access';

/** `java.time.DayOfWeek` names. */
export type DayOfWeek =
  | 'MONDAY'
  | 'TUESDAY'
  | 'WEDNESDAY'
  | 'THURSDAY'
  | 'FRIDAY'
  | 'SATURDAY'
  | 'SUNDAY';

/** Monday-first, the order the backend and `CalendarMonthGrid` use. */
export const DAYS_OF_WEEK: readonly DayOfWeek[] = [
  'MONDAY',
  'TUESDAY',
  'WEDNESDAY',
  'THURSDAY',
  'FRIDAY',
  'SATURDAY',
  'SUNDAY',
];

/** Backend `PerDayBasis`: days a monthly salary is divided by. */
export type PerDayBasis = 'CALENDAR_DAYS' | 'FIXED_30' | 'FIXED_26';

/** Backend `LeaveYearStartMonth`. */
export type LeaveYearStartMonth = 'JANUARY' | 'APRIL';

/** Backend `LeaveSystemDefault`: the three leave types every shop starts with. */
export type LeaveSystemDefault = 'CASUAL' | 'SICK' | 'UNPAID';

/** `HrSettingsResponse.WeeklyOffEntryDto`. */
export interface WeeklyOffEntryDto {
  /** YYYY-MM the days apply from. */
  effectiveFrom?: string | null;
  days?: DayOfWeek[] | null;
}

/** Backend `OutsideAction`: what an app check-in does outside the shop radius or without a location. */
export type OutsideAction = 'BLOCK' | 'FLAG';

/**
 * `HrSettingsResponse.AttendanceCaptureDto`: self check-in, biometric app check-in and location
 * check, defaults filled in.
 */
export interface AttendanceCaptureDto {
  /** Check-in from the browser was removed (hr-improvements R4): always false; never send true. */
  selfCheckIn: boolean;
  /**
   * Biometric app check-in (R1.1); off by default and independent of `selfCheckIn` (R1.2). Missing
   * on older backends (= off).
   */
  biometricApp?: boolean | null;
  /** Limits app punches to the shop radius. */
  locationCheck: boolean;
  /** null = shop location not set yet. */
  shopLat?: number | null;
  shopLng?: number | null;
  /** 30–1,000; default 100. */
  radiusMetres: number;
  outsideAction: OutsideAction;
  /** Away alerts with the defaults filled in (away-alerts L2.1); missing on older backends (= off). */
  awayAlerts?: AwayAlertsDto | null;
}

/**
 * `HrSettingsResponse.AwayAlertsDto` (away-alerts L2.1): while a worker is checked in, the phone
 * reports leaving and coming back to the shop area; a stretch away of at least
 * `awayAfterMinutes` flags the day and raises bell alerts.
 */
export interface AwayAlertsDto {
  enabled: boolean;
  /** 5–120; default 10. */
  awayAfterMinutes: number;
  /** Alert the people who mark attendance; default on. */
  notifyApprovers: boolean;
  /** Tell the worker; default on. */
  notifyWorker: boolean;
  /** Count only stretches during the employee's work hours; default on. */
  workHoursOnly: boolean;
}

/**
 * `UpdateHrSettingsRequest.AwayAlertsChange`: replaced as a whole, like the break; a null field is
 * its default. Turning it on needs the location check, the shop location and the Attendance app.
 */
export type AwayAlertsChange = { [K in keyof AwayAlertsDto]?: AwayAlertsDto[K] | null };

/** Away alerts limits (`HrSettingsValidator`). */
export const MIN_AWAY_AFTER_MINUTES = 5;
export const MAX_AWAY_AFTER_MINUTES = 120;
export const DEFAULT_AWAY_AFTER_MINUTES = 10;

/** `UpdateHrSettingsRequest.AttendanceCaptureChange`: a null/omitted field keeps its value. */
export type AttendanceCaptureChange = {
  [K in Exclude<keyof AttendanceCaptureDto, 'awayAlerts'>]?: AttendanceCaptureDto[K] | null;
} & {
  /** Replaced as a whole; null / left out = unchanged. */
  awayAlerts?: AwayAlertsChange | null;
};

/** Shop radius limits (`HrSettingsValidator`). */
export const MIN_RADIUS_METRES = 30;
export const MAX_RADIUS_METRES = 1000;
export const DEFAULT_RADIUS_METRES = 100;

/** Backend `PayslipLayout` (payslip-template P3). */
export type PayslipLayout = 'STANDARD' | 'COMPACT';

/** Backend `PayslipAccent` (P4): header band, table headings and the net pay box. */
export type PayslipAccent = 'GREY' | 'NAVY' | 'GREEN' | 'MAROON' | 'PURPLE';

/** `PayslipTemplate.Sections`: which parts the payslip prints (P5). */
export interface PayslipSections {
  shopAddress: boolean;
  designation: boolean;
  joinDate: boolean;
  /** Payment method and the last 4 digits of the account. */
  bankAccount: boolean;
  /** UAN and ESI number. */
  statutoryIds: boolean;
  dayCounts: boolean;
  employerContributions: boolean;
  advanceBalance: boolean;
  /** Net pay in words. */
  amountInWords: boolean;
  paymentNote: boolean;
}

/**
 * `PayslipTemplate` (payslip-template T1): how the shop's payslips look. The response fills in
 * every default; on PUT and for the preview it is sent whole.
 */
export interface PayslipTemplate {
  layout: PayslipLayout;
  accent: PayslipAccent;
  /** The bill's logo from Profile → Invoice. */
  showLogo: boolean;
  /** The bill's signature, above "Authorised Signatory". */
  showSignature: boolean;
  sections: PayslipSections;
  /** 1–40 characters; blank = "Payslip". */
  title: string;
  /** Under the header, up to 100 characters; null = none. */
  headerNote?: string | null;
  /** In the footer, up to 300 characters; null = none. */
  footerNote?: string | null;
}

/** `HrSettingsResponse.PayslipPicturesDto`: the bill pictures the payslip can show (T2.1). */
export interface PayslipPictures {
  logo: boolean;
  signature: boolean;
}

/** `HrSettingsResponse`: settings with defaults filled in; `saved = false` = nothing stored yet. */
export interface HrSettingsResponse {
  saved: boolean;
  weeklyOffSchedule?: WeeklyOffEntryDto[] | null;
  /** Weekly-off days that apply this month. */
  currentWeeklyOffDays?: DayOfWeek[] | null;
  workStart?: string | null;
  workEnd?: string | null;
  graceMinutes?: number | null;
  /** HH:mm the daily break starts; null = no break (team-app-fixes R14.1). */
  breakStart?: string | null;
  /** Break length, 5–180; null = no break. */
  breakMinutes?: number | null;
  /** Extra minutes before "Late from break", 0–60; 0 when a break is set without one. */
  breakBufferMinutes?: number | null;
  halfDayBelowHours?: number | null;
  overtimeEnabled?: boolean | null;
  overtimeMultiplier?: number | null;
  perDayBasis?: PerDayBasis | null;
  leaveYearStartMonth?: LeaveYearStartMonth | null;
  /** Day 1–28 the salary month starts on; null = 1 (calendar month). */
  payCycleStartDay?: number | null;
  /** Days before attendance closes to remind (default 2, 0 = none); missing on older backends. */
  lockReminderDays?: number | null;
  /** Days for the payroll review after the close (default 3); missing on older backends. */
  reviewDays?: number | null;
  /** The shop's salary structure; null = never set (off). */
  salaryStructure?: SalaryStructure | null;
  /** PF, ESI and professional tax switches; missing on older backends (= all off). */
  statutory?: StatutorySettings | null;
  /** Salary month (`YYYY-MM`) today falls in; missing on older backends (work it out locally). */
  currentSalaryPeriod?: string | null;
  /** Missing on older backends (= everything off). */
  attendanceCapture?: AttendanceCaptureDto | null;
  /**
   * Current (not exited) employees with an active paired Attendance app phone, as of this read
   * (R1.9); shown whatever the switch says. Missing on older backends (= 0).
   */
  pairedEmployeeCount?: number | null;
  /** The shop's named shifts (employee-shifts S1); missing on older backends (= none). */
  shifts?: ShiftDto[] | null;
  /** The payslip template, defaults filled in; missing on older backends (= today's payslip). */
  payslip?: PayslipTemplate | null;
  /** Whether the bill logo and signature exist; missing on older backends (= none). */
  payslipPictures?: PayslipPictures | null;
  /** Send back on PUT for lost-update protection; null = never saved. */
  revision?: number | null;
  updatedAt?: string | null;
}

/**
 * `HrSettingsResponse.ShiftDto` / `HrSettings.Shift` (employee-shifts S1.1): a named shift. A null
 * optional part uses the shop's value.
 */
export interface WorkShift {
  /** null on a new shift in a save; the server gives it an id. */
  id?: string | null;
  name: string;
  /** HH:mm. */
  workStart: string;
  /** HH:mm, after the start on the same day (no night shifts). */
  workEnd: string;
  breakStart?: string | null;
  breakMinutes?: number | null;
  breakBufferMinutes?: number | null;
  graceMinutes?: number | null;
}

export interface ShiftDto extends WorkShift {
  id: string;
  /** Current employees on it today (S1.4). */
  activeEmployees: number;
}

/** Server limits (`HrSettingsValidator`). */
export const MAX_SHIFTS = 20;
export const MAX_SHIFT_NAME_LENGTH = 30;
export const MAX_SHIFT_GRACE_MINUTES = 120;

/** `UpdateHrSettingsRequest.WeeklyOffChange`. */
export interface WeeklyOffChange {
  /** YYYY-MM the new days apply from. */
  effectiveFrom: string;
  days: DayOfWeek[];
}

/**
 * `UpdateHrSettingsRequest.BreakTime`: the shop's break, replaced as a whole. `{}` (or all null)
 * turns the break off.
 */
export interface BreakTimeChange {
  breakStart?: string | null;
  breakMinutes?: number | null;
  breakBufferMinutes?: number | null;
}

/** Server limits (`HrSettingsValidator`). */
export const MIN_BREAK_MINUTES = 5;
export const MAX_BREAK_MINUTES = 180;
export const MAX_BREAK_BUFFER_MINUTES = 60;

/**
 * `UpdateHrSettingsRequest`. Partial: a null/omitted field keeps its current value.
 * `revision` is required once settings have been saved (stale = 409 `HR_CONCURRENT_UPDATE`).
 */
export interface UpdateHrSettingsRequest {
  /** null = weekly off unchanged. */
  weeklyOff?: WeeklyOffChange | null;
  workStart?: string | null;
  workEnd?: string | null;
  graceMinutes?: number | null;
  /** Replaced as a whole; null / left out = break unchanged, `{}` = no break. */
  breakTime?: BreakTimeChange | null;
  halfDayBelowHours?: number | null;
  overtimeEnabled?: boolean | null;
  overtimeMultiplier?: number | null;
  perDayBasis?: PerDayBasis | null;
  leaveYearStartMonth?: LeaveYearStartMonth | null;
  /** Day 1–28 the salary month starts on; null = 1 (calendar month). */
  payCycleStartDay?: number | null;
  /** 0–7; null = unchanged. */
  lockReminderDays?: number | null;
  /** 1–10; null = unchanged. */
  reviewDays?: number | null;
  /** Replaced as a whole; null = unchanged. */
  salaryStructure?: SalaryStructure | null;
  /** Replaced as a whole; null = unchanged. */
  statutory?: StatutorySettings | null;
  /** null = unchanged. */
  attendanceCapture?: AttendanceCaptureChange | null;
  /**
   * Replaced as a whole; null = unchanged. A shift left out is removed, unless someone is on it
   * today or later (409 `HR_SHIFT_IN_USE`).
   */
  shifts?: WorkShift[] | null;
  /** Replaced as a whole; null = unchanged. */
  payslip?: PayslipTemplate | null;
  revision?: number | null;
}

/** `HrSetupStatusResponse`: what the get-started guide needs (R13.6). */
export interface HrSetupStatusResponse {
  settingsSaved: boolean;
  /** Active employees. */
  employeeCount: number;
  attendanceMarked: boolean;
}

/** `HolidayResponse`. */
export interface HolidayResponse {
  id: string;
  /** yyyy-MM-dd. */
  date: string;
  name: string;
  year?: number | null;
}

/** `SaveHolidayRequest`. */
export interface SaveHolidayRequest {
  /** yyyy-MM-dd. */
  date: string;
  name: string;
}

/**
 * Backend `LeaveJoinRule` (hr-improvements R3): how someone who joins during the leave year gets
 * the quota. Every result is rounded down to a half day.
 */
export type LeaveJoinRule = 'FULL' | 'MONTHLY' | 'QUARTERLY' | 'DAILY';

/** Rule offered first and used when a new leave type is added. */
export const DEFAULT_LEAVE_JOIN_RULE: LeaveJoinRule = 'MONTHLY';

/** `HolidayImportPreviewResponse.Status`. */
export type HolidayImportStatus = 'NEW' | 'EXISTS' | 'PROBLEM';

/** `HolidayImportPreviewResponse.Row`: one non-empty row of an uploaded holiday file. */
export interface HolidayImportRow {
  /** Row number as Excel shows it (header = 1). */
  row: number;
  /** yyyy-MM-dd; null when the date could not be read. */
  date?: string | null;
  name?: string | null;
  status: HolidayImportStatus;
  /** Plain-English reason; set only for PROBLEM. */
  problem?: string | null;
}

/** `HolidayImportPreviewResponse`: what a file would add; nothing is saved yet. */
export interface HolidayImportPreviewResponse {
  rows: HolidayImportRow[];
}

/** `BulkHolidaysResponse`. */
export interface BulkHolidaysResponse {
  added: number;
  skipped: number;
}

/** `LeaveTypeResponse`. */
export interface LeaveTypeResponse {
  id: string;
  name: string;
  paid?: boolean | null;
  /** null = no limit. */
  yearlyQuotaDays?: number | null;
  /** Missing on older backends; a type saved before rules existed reads DAILY. */
  joinRule?: LeaveJoinRule | null;
  /** Most working days in a row one request (with touching ones) may cover; null = no limit. */
  maxConsecutiveDays?: number | null;
  active?: boolean | null;
  /** null = made by the shop. */
  systemDefault?: LeaveSystemDefault | null;
}

/** `SaveLeaveTypeRequest`. */
export interface SaveLeaveTypeRequest {
  name: string;
  paid: boolean;
  /** Days per leave year; null = no limit. */
  yearlyQuotaDays?: number | null;
  /** null = MONTHLY on create, unchanged on update. */
  joinRule?: LeaveJoinRule | null;
  /**
   * 1–90, null = no limit. A PUT is a full update for this field (like `yearlyQuotaDays`): always
   * send the current value, or the limit is cleared.
   */
  maxConsecutiveDays: number | null;
  /** null = active on create, unchanged on update. */
  active?: boolean | null;
}

/** Roles that have a row in the HR role grid (the owner always has everything). */
export type HrGridRole = 'ADMIN' | 'MANAGER' | 'CASHIER';

export const HR_GRID_ROLES: readonly HrGridRole[] = ['ADMIN', 'MANAGER', 'CASHIER'];

/** `HrRolePermissionsResponse`. Backend types are `Map<String, List<String>>`. */
export interface HrRolePermissionsResponse {
  /** Effective row per grid role (stored, else default), permission names in enum order. */
  roles: Partial<Record<HrGridRole, HrPermission[]>>;
  /** Dependency rules the grid auto-ticks: permission → the permissions it needs. */
  requires: Partial<Record<HrPermission, HrPermission[]>>;
  /** null = never saved (all rows are the defaults). */
  updatedAt?: string | null;
  /** People with their own permissions; missing on a backend without per-person permissions. */
  members?: HrMemberPermissions[];
}

/** One person's own permissions; they count only while the person still has `role`. */
export interface HrMemberPermissions {
  userId: string;
  role: HrGridRole;
  permissions: HrPermission[];
}

/** `UpdateHrMemberPermissionsRequest`; both lists are required. */
export interface UpdateHrMemberPermissionsRequest {
  permissions: HrPermission[];
  /** Every permission the screen shows, so an unticked one is a decision. */
  knownPermissions: HrPermission[];
}

/** `UpdateHrRolePermissionsRequest`: a role left out keeps its current row. */
export interface UpdateHrRolePermissionsRequest {
  roles: Partial<Record<HrGridRole, HrPermission[]>>;
  /**
   * Every permission the grid shows, so an unticked one is a decision. Without it, a permission
   * unticked for every role would fall back to its role default on the server (backend
   * `RolePermissionService`).
   */
  knownPermissions?: HrPermission[];
}
