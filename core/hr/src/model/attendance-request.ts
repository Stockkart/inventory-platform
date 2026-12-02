/**
 * Attendance requests on the web (team-app-requests-notices R2.3): the shapes come from
 * `@inventory-platform/attendance-protocol`, shared with the Stockkart Team app; the labels are
 * the web's.
 */
import type {
  AttendanceRequestReason,
  AttendanceRequestResponse,
  AttendanceRequestStatus,
  AttendanceRequestsPageResponse,
  DecideAttendanceRequestRequest,
} from '@inventory-platform/attendance-protocol';

export type {
  AttendanceRequestReason,
  AttendanceRequestResponse,
  AttendanceRequestStatus,
  AttendanceRequestsPageResponse,
  DecideAttendanceRequestRequest,
};

export const ATTENDANCE_REQUEST_REASON_LABELS: Record<AttendanceRequestReason, string> = {
  NO_INTERNET: 'No internet',
  PHONE_NOT_WORKING: 'Phone not working',
  FORGOT: 'Forgot to check in',
  OTHER: 'Other',
};

export const ATTENDANCE_REQUEST_STATUS_LABELS: Record<AttendanceRequestStatus, string> = {
  PENDING: 'Waiting',
  APPROVED: 'Approved',
  REJECTED: 'Rejected',
  WITHDRAWN: 'Withdrawn',
};

/** "in 09:10 · out 18:30", "in 09:10", "out 18:30". */
export function requestTimesText(checkIn?: string | null, checkOut?: string | null): string {
  return [checkIn ? `in ${checkIn}` : null, checkOut ? `out ${checkOut}` : null]
    .filter(Boolean)
    .join(' · ');
}

/** Query params of `GET /hr/attendance-requests`. */
export interface AttendanceRequestListParams {
  /** null = every status. */
  status?: AttendanceRequestStatus | null;
  page?: number;
  size?: number;
}
