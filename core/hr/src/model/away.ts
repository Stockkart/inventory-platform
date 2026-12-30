/**
 * Away alerts on the registers (away-alerts L4.4, L5.1): the stretches a checked-in worker was
 * away from the shop area long enough to count. Display only: worked time and pay never change.
 */
import type { AttendanceRowResponse, AwaySession } from './attendance.types';
import { NEXT_DAY_MARK, nextMorningFlags, workDayMinutes } from './attendance-draft';

/**
 * Minutes from `from` to `to` (HH:mm); null when either is not a time. With night hours
 * (`nextMorningBefore`, employee-shifts S6.3) a `to` after midnight is on the next morning.
 */
export function awaySessionMinutes(
  s: AwaySession,
  nextMorningBefore?: string | null,
): number | null {
  if (!s.to) return null;
  const [a, b] = workDayMinutes([s.from, s.to], nextMorningBefore);
  return a != null && b != null && b >= a ? b - a : null;
}

/**
 * "Away 14:05–14:30 (25 min)"; "Away from 14:05" while still away (or when the day ended
 * without a return or check-out). A time on a night shift's next morning reads "02:10 (+1)".
 */
export function awayLine(s: AwaySession, nextMorningBefore?: string | null): string {
  const [fromNext, toNext] = nextMorningFlags([s.from, s.to], nextMorningBefore);
  const from = fromNext ? `${s.from}${NEXT_DAY_MARK}` : s.from;
  if (!s.to) return `Away from ${from}`;
  const to = toNext ? `${s.to}${NEXT_DAY_MARK}` : s.to;
  const minutes = awaySessionMinutes(s, nextMorningBefore);
  return `Away ${from}–${to}${minutes != null ? ` (${minutes} min)` : ''}`;
}

/** Every counting stretch of a daily row, oldest first; empty when none (or an older backend). */
export function awayLines(
  row: Pick<AttendanceRowResponse, 'awaySessions'> &
    Partial<Pick<AttendanceRowResponse, 'nextMorningBefore'>>,
): string[] {
  return (row.awaySessions ?? []).map((s) => awayLine(s, row.nextMorningBefore));
}

/** The chip on a row or day with a counting stretch, like "Late from break". */
export const AWAY_FROM_SHOP_CHIP = 'Away from shop';
