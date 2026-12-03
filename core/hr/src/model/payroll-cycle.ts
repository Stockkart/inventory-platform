/**
 * The payroll calendar of a salary month (payroll-cycle P1–P4), mirroring the backend
 * (`PayCycle`, `PayrollCycleJob`): attendance closes at the end of the cycle's last day, the
 * reminder goes out `lockReminderDays` before it (0 = none), and the review runs for `reviewDays`
 * after it. Dates are `yyyy-MM-dd` calendar days; `today` is the shop's (Asia/Kolkata) date.
 */
import { cycleRange } from './format.js';

/** Defaults the backend fills in when a shop never saved them. */
export const DEFAULT_LOCK_REMINDER_DAYS = 2;
export const DEFAULT_REVIEW_DAYS = 3;
export const MAX_LOCK_REMINDER_DAYS = 7;
export const MAX_REVIEW_DAYS = 10;

/** `date` moved by `days` calendar days (UTC arithmetic: no time-zone shift). */
export function addDays(date: string, days: number): string {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

export interface CycleTimeline {
  from: string;
  /** The last day: attendance closes at its end. */
  closesOn: string;
  /** The day the reminder goes out; null when reminders are off. */
  remindOn: string | null;
  /** The last day of the review. */
  reviewBy: string;
}

export function cycleTimeline(
  period: string,
  startDay: number | null | undefined,
  lockReminderDays: number | null | undefined,
  reviewDays: number | null | undefined,
): CycleTimeline {
  const { from, to } = cycleRange(period, startDay);
  const remind = lockReminderDays ?? DEFAULT_LOCK_REMINDER_DAYS;
  return {
    from,
    closesOn: to,
    remindOn: remind > 0 ? addDays(to, -remind) : null,
    reviewBy: addDays(to, reviewDays ?? DEFAULT_REVIEW_DAYS),
  };
}

/** Where a salary month stands (P4.1). */
export type CycleState = 'OPEN' | 'IN_REVIEW' | 'REVIEW_OVERDUE' | 'FINALISED';

export function cycleState(timeline: CycleTimeline, today: string, finalised: boolean): CycleState {
  if (finalised) return 'FINALISED';
  if (today <= timeline.closesOn) return 'OPEN';
  return today <= timeline.reviewBy ? 'IN_REVIEW' : 'REVIEW_OVERDUE';
}

/** Today in India as `yyyy-MM-dd`, whatever the browser's time zone. */
export function todayInIndia(now: Date = new Date()): string {
  return new Date(now.getTime() + 330 * 60_000).toISOString().slice(0, 10);
}
