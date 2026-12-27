/**
 * Leave DTOs, 1:1 with `com.inventory.hr.rest.dto` (`LeaveController`, `LeaveBalanceController`).
 * Days are numbers with halves (BigDecimal on the server).
 */
import type { PageMeta } from './employee.types';

/**
 * `LeaveRequestStatus` (R6.8). `CANCEL_REQUESTED` is approved leave the employee asked to cancel;
 * it still counts as approved leave until an approver decides.
 */
export type LeaveRequestStatus =
  | 'PENDING'
  | 'APPROVED'
  | 'REJECTED'
  | 'CANCELLED'
  | 'CANCEL_REQUESTED';

export const LEAVE_REQUEST_STATUSES: readonly LeaveRequestStatus[] = [
  'PENDING',
  'CANCEL_REQUESTED',
  'APPROVED',
  'REJECTED',
  'CANCELLED',
];

/** `LeaveOrigin`: RECORDED requests start APPROVED (R6.6). */
export type LeaveOrigin = 'SELF_SERVICE' | 'RECORDED';

/** `LeaveRequestResponse`. */
export interface LeaveRequestResponse {
  id: string;
  employeeId: string;
  employeeCode?: string | null;
  employeeName?: string | null;
  leaveTypeId: string;
  /** Display name of the leave type; null when the type no longer exists (run B4). */
  leaveTypeName?: string | null;
  fromDate: string;
  toDate: string;
  halfDay: boolean;
  days: number;
  reason?: string | null;
  decisionNote?: string | null;
  status: LeaveRequestStatus;
  origin: LeaveOrigin;
  requestedByUserId?: string | null;
  decidedAt?: string | null;
  decidedByUserId?: string | null;
  leaveYear?: string | null;
  createdAt?: string | null;
  /** ISO instant; set while CANCEL_REQUESTED and kept on a cancellation that was approved. */
  cancelRequestedAt?: string | null;
  /** The employee's note when asking to cancel. */
  cancelReason?: string | null;
  /** The approver's note on approving the cancellation or keeping the leave. */
  cancelDecisionNote?: string | null;
}

/** `LeaveRequestsPageResponse`. */
export interface LeaveRequestsPageResponse {
  items: LeaveRequestResponse[];
  page: PageMeta;
}

/** Query of `GET /leave-requests` (size 1–100). */
export interface LeaveRequestListParams {
  status?: LeaveRequestStatus;
  employeeId?: string;
  page?: number;
  size?: number;
}

/** `RecordLeaveRequest`: leave recorded for an employee, approved at once. */
export interface RecordLeaveRequest {
  employeeId: string;
  leaveTypeId: string;
  fromDate: string;
  toDate: string;
  /** Only when fromDate = toDate. */
  halfDay?: boolean | null;
  reason?: string | null;
}

/** `LeaveDecisionRequest`: approve, reject or cancel; the note is optional. */
export interface LeaveDecisionRequest {
  note?: string | null;
}

/**
 * Staff actions on one request. `approve-cancel` and `keep` decide an employee's request to cancel
 * approved leave (APPROVE_LEAVE, only from CANCEL_REQUESTED).
 */
export type LeaveDecision = 'approve' | 'reject' | 'cancel' | 'approve-cancel' | 'keep';

/** A row action in the leave table: a staff decision, or the employee taking back a cancel request. */
export type LeaveRowAction = LeaveDecision | 'withdraw';

/** Query of `GET /leave-requests/preview`. */
export interface LeavePreviewParams {
  employeeId: string;
  leaveTypeId: string;
  from: string;
  to: string;
  halfDay?: boolean;
}

/** `LeavePreviewResponse` (R6.13). */
export interface LeavePreviewResponse {
  days: number;
  paid: boolean;
  /** null = no limit. */
  available?: number | null;
  exceedsBalance: boolean;
  leaveYear: string;
  /** The type's limit; null = no limit (or an older backend). */
  maxConsecutiveDays?: number | null;
  /** Working days in a row with the employee's touching requests of the same type. */
  consecutiveDays?: number | null;
  /** True when the request would go over the type's "max days in a row"; the server refuses it. */
  blocked?: boolean | null;
  blockedCode?: string | null;
  /** Plain words, e.g. "Casual leave: at most 3 days in a row". */
  blockedMessage?: string | null;
}

/** `LeaveBalanceRow.Balance`. */
export interface LeaveBalance {
  leaveTypeId: string;
  leaveTypeName: string;
  paid: boolean;
  /** Prorated in the first leave year; null = no limit. */
  quota?: number | null;
  used: number;
  /** quota − used; null = no limit. */
  available?: number | null;
}

/** `LeaveBalanceRow`: one employee's balances for a leave year. */
export interface LeaveBalanceRow {
  employeeId: string;
  code: string;
  name: string;
  leaveYear: string;
  balances: LeaveBalance[];
}

/** `LeaveRequestValidator` limits. */
export const MAX_LEAVE_DAYS = 90;
export const MAX_LEAVE_TEXT_LENGTH = 500;
