/**
 * Away alerts on the registers (away-alerts L4.4, L5.1): the stretches a checked-in worker was
 * away from the shop area long enough to count. Display only: worked time and pay never change.
 */
import type { AttendanceRowResponse, AwaySession } from './attendance.types';

/** Minutes from `from` to `to` (both HH:mm, same day); null when either is not a time. */
export function awaySessionMinutes(s: AwaySession): number | null {
  if (!s.to) return null;
  const m = (t: string) => {
    const match = /^(\d{2}):(\d{2})$/.exec(t);
    return match ? Number(match[1]) * 60 + Number(match[2]) : null;
  };
  const a = m(s.from);
  const b = m(s.to);
  return a != null && b != null && b >= a ? b - a : null;
}

/**
 * "Away 14:05–14:30 (25 min)"; "Away from 14:05" while still away (or when the day ended
 * without a return or check-out).
 */
export function awayLine(s: AwaySession): string {
  if (!s.to) return `Away from ${s.from}`;
  const minutes = awaySessionMinutes(s);
  return `Away ${s.from}–${s.to}${minutes != null ? ` (${minutes} min)` : ''}`;
}

/** Every counting stretch of a daily row, oldest first; empty when none (or an older backend). */
export function awayLines(row: Pick<AttendanceRowResponse, 'awaySessions'>): string[] {
  return (row.awaySessions ?? []).map(awayLine);
}

/** The chip on a row or day with a counting stretch, like "Late from break". */
export const AWAY_FROM_SHOP_CHIP = 'Away from shop';
