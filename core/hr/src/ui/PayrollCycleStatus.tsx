import { Alert } from '@inventory-platform/ui-kit';
import {
  addDays,
  cycleState,
  cycleTimeline,
  formatDayShort,
  formatMonth,
  todayInIndia,
  type HrSettingsResponse,
} from '@inventory-platform/hr/types';

export interface PayrollCycleStatusProps {
  period: string;
  /** The started run's last day (it keeps the dates it was made with); null = not started. */
  toDate?: string | null;
  finalised: boolean;
  settings: HrSettingsResponse | undefined;
  /** Tests pin the day. */
  today?: string;
}

/**
 * Where the salary month stands (payroll-cycle P4.1): open until its last day, then in the
 * payroll review until the review date, then past it. Nothing for a finalised month.
 */
export function PayrollCycleStatus({
  period,
  toDate,
  finalised,
  settings,
  today = todayInIndia(),
}: PayrollCycleStatusProps) {
  const base = cycleTimeline(
    period,
    settings?.payCycleStartDay,
    settings?.lockReminderDays,
    settings?.reviewDays,
  );
  const reviewDays = settings?.reviewDays ?? 3;
  const timeline = toDate
    ? { ...base, closesOn: toDate, reviewBy: addDays(toDate, reviewDays) }
    : base;
  const state = cycleState(timeline, today, finalised);
  const month = formatMonth(period);
  switch (state) {
    case 'OPEN':
      return (
        <Alert variant="info">
          Attendance for {month} closes at the end of {formatDayShort(timeline.closesOn)}. After
          that, only people who run payroll can change it.
        </Alert>
      );
    case 'IN_REVIEW':
      return (
        <Alert variant="info">
          Attendance for {month} is closed for review. Check the numbers, fix what is wrong, and
          submit by {formatDayShort(timeline.reviewBy)}.
        </Alert>
      );
    case 'REVIEW_OVERDUE':
      return (
        <Alert variant="warning">
          The review date for {month} ({formatDayShort(timeline.reviewBy)}) has passed. Check the
          numbers and submit.
        </Alert>
      );
    default:
      return null;
  }
}
