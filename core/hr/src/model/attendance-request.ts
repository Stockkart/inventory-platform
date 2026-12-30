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
import { NEXT_DAY_MARK, nextMorningFlags, workDayMinutes } from './attendance-draft';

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

/**
 * "in 09:10 · out 18:30", "in 09:10", "out 18:30". With night hours (`nextMorningBefore` from the
 * request row, employee-shifts S6.3) a time on the next morning reads "out 06:00 (+1)".
 */
export function requestTimesText(
  checkIn?: string | null,
  checkOut?: string | null,
  nextMorningBefore?: string | null,
): string {
  const [inNext, outNext] = nextMorningFlags([checkIn, checkOut], nextMorningBefore);
  return [
    checkIn ? `in ${checkIn}${inNext ? NEXT_DAY_MARK : ''}` : null,
    checkOut ? `out ${checkOut}${outNext ? NEXT_DAY_MARK : ''}` : null,
  ]
    .filter(Boolean)
    .join(' · ');
}

/**
 * The approval dialog's check of the two times, before saving: at least one, `HH:mm`, and the
 * check-out after the check-in. With night hours (`nextMorningBefore`, employee-shifts S6.5) a
 * check-out earlier than the check-in is the next morning, as on the server. Null = fine.
 */
export function validateRequestTimes(
  checkIn: string,
  checkOut: string,
  nextMorningBefore?: string | null,
): string | null {
  if (!checkIn && !checkOut) return 'Give the check-in time, the check-out time, or both.';
  if ((checkIn && !TIME.test(checkIn)) || (checkOut && !TIME.test(checkOut))) {
    return 'Times must look like 09:30.';
  }
  const [a, b] = workDayMinutes([checkIn, checkOut], nextMorningBefore);
  if (a != null && b != null && b <= a) return 'Check-out must be after check-in.';
  return null;
}

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

/** Query params of `GET /hr/attendance-requests`. */
export interface AttendanceRequestListParams {
  /** null = every status. */
  status?: AttendanceRequestStatus | null;
  page?: number;
  size?: number;
}
