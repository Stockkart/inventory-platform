import type {
  AttendanceRowResponse,
  AttendanceSession,
  DayStatus,
  ManualMarkReason,
  SaveAttendanceDayRow,
  SaveAttendanceStatus,
} from './attendance.types';
import {
  MAX_ATTENDANCE_NOTE_LENGTH,
  MAX_ATTENDANCE_ROWS,
  MAX_DAY_SESSIONS,
  MAX_MARK_REASON_TEXT_LENGTH,
} from './attendance.types';

/** One check-in / check-out pair as typed; '' = not given. */
export interface DraftSession {
  in: string;
  out: string;
}

/**
 * Editable copy of one daily-register row. `status` is what the screen shows; it starts as the
 * resolved status and becomes a save status once the user picks one. `sessions` always has at
 * least one (possibly blank) pair; a single pair is the old in / out.
 */
export interface AttendanceDraft {
  status: DayStatus;
  sessions: DraftSession[];
  note: string;
}

export const BLANK_SESSION: DraftSession = { in: '', out: '' };

/** A draft with no times: one blank pair. */
export function noSessions(): DraftSession[] {
  return [{ ...BLANK_SESSION }];
}

/**
 * The day's sessions as stored: `sessions` when the server sends them, else the one
 * `[inTime, outTime]` (older backends, or a mark with only an in-time). Empty = no times.
 */
export function rowSessions(row: {
  sessions?: AttendanceSession[] | null;
  inTime?: string | null;
  outTime?: string | null;
}): AttendanceSession[] {
  if (row.sessions && row.sessions.length > 0) return row.sessions;
  if (row.inTime) return [{ in: row.inTime, out: row.outTime ?? null }];
  return [];
}

/** Shown after a time that is on the next morning: "06:10 (+1)" (employee-shifts S6.3). */
export const NEXT_DAY_MARK = ' (+1)';

function minuteOf(t: string | null | undefined): number | null {
  const match = t ? /^(\d{2}):(\d{2})$/.exec(t) : null;
  return match ? Number(match[1]) * 60 + Number(match[2]) : null;
}

/**
 * Minutes from the work date's midnight of a day's times, in order (employee-shifts S6.3); null
 * for a blank or bad time. With night hours (`nextMorningBefore` set, from the server's row) a
 * time before that, or earlier than the time before it, is on the next morning (+1440), and so is
 * every later time. Without, every time is on the day itself. Mirrors the server's
 * `WorkDates.Reading`.
 */
export function workDayMinutes(
  times: readonly (string | null | undefined)[],
  nextMorningBefore?: string | null,
): (number | null)[] {
  const cutoff = minuteOf(nextMorningBefore);
  let next = false;
  let previous = -1;
  return times.map((t) => {
    const m = minuteOf(t);
    if (m == null) return null;
    if (cutoff != null && !next && (m < cutoff || m < previous)) next = true;
    previous = m;
    return next ? m + 24 * 60 : m;
  });
}

/** Which of a day's times, in order, are on the next morning (see {@link workDayMinutes}). */
export function nextMorningFlags(
  times: readonly (string | null | undefined)[],
  nextMorningBefore?: string | null,
): boolean[] {
  return workDayMinutes(times, nextMorningBefore).map((m) => m != null && m >= 24 * 60);
}

/**
 * "09:02–13:01, from 13:48"; an open last session reads "from 13:48". '' = no session. With night
 * hours a time on the next morning reads "06:10 (+1)".
 */
export function formatSessions(
  sessions: readonly AttendanceSession[] | null | undefined,
  nextMorningBefore?: string | null,
): string {
  const list = sessions ?? [];
  const next = nextMorningFlags(
    list.flatMap((s) => [s.in, s.out]),
    nextMorningBefore,
  );
  const at = (t: string, i: number) => (next[i] ? `${t}${NEXT_DAY_MARK}` : t);
  return list
    .map((s, i) =>
      s.out ? `${at(s.in, 2 * i)}–${at(s.out, 2 * i + 1)}` : `from ${at(s.in, 2 * i)}`,
    )
    .join(', ');
}

/** Pairs the user actually filled in: blank pairs (an unused "add") are dropped. */
function filledSessions(sessions: readonly DraftSession[]): DraftSession[] {
  return sessions.filter((s) => s.in !== '' || s.out !== '');
}

/** Statuses the daily screen's segmented control can set directly (Leave goes through leave). */
export const DAILY_MARK_STATUSES = ['PRESENT', 'ABSENT', 'HALF_DAY'] as const;
export type DailyMarkStatus = (typeof DAILY_MARK_STATUSES)[number];

/**
 * The status the day's own mark controls. On half-day leave the mark is the other half of the
 * day, so the control edits `otherHalf` rather than the overall LEAVE.
 */
export function markedStatus(row: AttendanceRowResponse): DayStatus {
  return row.halfDayLeave ? row.otherHalf ?? 'UNMARKED' : row.status;
}

/** Full-day leave: the server rejects marks (HR_DAY_HAS_LEAVE), so the row is read-only. */
export function isFullDayLeave(row: AttendanceRowResponse): boolean {
  return row.status === 'LEAVE' && !row.halfDayLeave;
}

export function draftFromRow(row: AttendanceRowResponse): AttendanceDraft {
  const stored = rowSessions(row).map((s) => ({ in: s.in, out: s.out ?? '' }));
  return {
    status: markedStatus(row),
    sessions: stored.length > 0 ? stored : noSessions(),
    note: row.note ?? '',
  };
}

/** Times only make sense for a day the employee came in. */
export function takesTimes(status: DayStatus): boolean {
  return status === 'PRESENT' || status === 'HALF_DAY';
}

/** A note is kept with a stored mark, so it needs a status that is saved as a mark. */
export function takesNote(status: DayStatus): boolean {
  return toSaveStatus(status) !== null && status !== 'UNMARKED';
}

/** Draft status → `PUT /attendance/days` status; null = cannot be sent (Leave, Not employed). */
export function toSaveStatus(status: DayStatus): SaveAttendanceStatus | null {
  switch (status) {
    case 'PRESENT':
    case 'ABSENT':
    case 'HALF_DAY':
    case 'WEEK_OFF':
    case 'HOLIDAY':
    case 'UNMARKED':
      return status;
    default:
      return null;
  }
}

export function draftChanged(row: AttendanceRowResponse, draft: AttendanceDraft): boolean {
  const original = draftFromRow(row);
  return (
    original.status !== draft.status ||
    sessionsKey(original.sessions) !== sessionsKey(draft.sessions) ||
    original.note.trim() !== draft.note.trim()
  );
}

function sessionsKey(sessions: readonly DraftSession[]): string {
  return filledSessions(sessions)
    .map((s) => `${s.in}-${s.out}`)
    .join(',');
}

/**
 * Rows to send for a save: only changed, editable rows (full-day leave and Leave/Not-employed
 * drafts are never sent). Times are dropped for statuses that do not take them so a stale
 * in-time from "Present" does not stick to "Absent". One pair goes as `inTime` / `outTime` as
 * before; several go as `sessions` (R13.6).
 */
export function buildSaveRows(
  date: string,
  rows: readonly AttendanceRowResponse[],
  drafts: Readonly<Record<string, AttendanceDraft>>,
): SaveAttendanceDayRow[] {
  const out: SaveAttendanceDayRow[] = [];
  for (const row of rows) {
    const draft = drafts[row.employeeId];
    if (!draft || isFullDayLeave(row) || !draftChanged(row, draft)) continue;
    const status = toSaveStatus(draft.status);
    if (status === null) continue;
    const sessions = takesTimes(draft.status) ? filledSessions(draft.sessions) : [];
    const note = takesNote(draft.status) ? draft.note.trim() : '';
    const first = sessions[0];
    const saved: SaveAttendanceDayRow = {
      employeeId: row.employeeId,
      date,
      status,
      inTime: sessions.length === 1 && first.in ? first.in : null,
      outTime: sessions.length === 1 && first.out ? first.out : null,
      note: note || null,
    };
    if (sessions.length > 1) {
      saved.sessions = sessions.map((s) => ({ in: s.in, out: s.out || null }));
    }
    out.push(saved);
  }
  return out;
}

/** Splits rows into calls of at most `size` (server cap 500). */
export function chunkRows<T>(rows: readonly T[], size = MAX_ATTENDANCE_ROWS): T[][] {
  const chunks: T[][] = [];
  for (let i = 0; i < rows.length; i += size) chunks.push(rows.slice(i, i + size));
  return chunks;
}

/**
 * Client copy of `AttendanceDayValidator` checks, so the user sees a reason before saving. With
 * night hours (`nextMorningBefore`, employee-shifts S6.5) an out-time earlier than the in-time is
 * the next morning.
 */
export function validateDraft(
  draft: AttendanceDraft,
  nextMorningBefore?: string | null,
): string | null {
  const sessions = takesTimes(draft.status) ? filledSessions(draft.sessions) : [];
  if (sessions.length === 1) {
    const [only] = sessions;
    const [a, b] = workDayMinutes([only.in, only.out], nextMorningBefore);
    if (a != null && b != null && b <= a) {
      return nextMorningBefore
        ? 'Out-time must be after in-time'
        : 'Out-time must be after in-time on the same day';
    }
  } else if (sessions.length > 1) {
    const problem = validateSessions(sessions, nextMorningBefore);
    if (problem) return problem;
  }
  if (draft.note.trim().length > MAX_ATTENDANCE_NOTE_LENGTH) {
    return `A note may have at most ${MAX_ATTENDANCE_NOTE_LENGTH} characters`;
  }
  return null;
}

/** Several sessions: the server's `AttendanceDayValidator` rules and messages. */
function validateSessions(
  sessions: readonly DraftSession[],
  nextMorningBefore?: string | null,
): string | null {
  if (sessions.length > MAX_DAY_SESSIONS) {
    return `A day may have at most ${MAX_DAY_SESSIONS} sessions`;
  }
  if (sessions.some((s) => !s.in)) return 'Every session needs a check-in time';
  if (sessions.slice(0, -1).some((s) => !s.out)) {
    return 'Only the last session may be without a check-out time';
  }
  const times = workDayMinutes(
    sessions.flatMap((s) => (s.out ? [s.in, s.out] : [s.in])),
    nextMorningBefore,
  );
  const outOfOrder = times.some((t, i) => {
    const before = i > 0 ? times[i - 1] : null;
    return t != null && before != null && t <= before;
  });
  if (outOfOrder) {
    return nextMorningBefore
      ? `Each time must be after the one before (night hours: a time before ${nextMorningBefore} is the next morning)`
      : 'Each time must be after the one before (no overnight sessions)';
  }
  return null;
}

/**
 * Client copy of the hand-mark reason rule (R7.3–R7.4): a quick pick is required; "Other" also
 * needs 1–{@link MAX_MARK_REASON_TEXT_LENGTH} characters after trimming, so whitespace-only text
 * counts as empty. Returns the message to show, or null when the reason can be saved.
 */
export function validateMarkReason(
  reason: ManualMarkReason | null,
  reasonText: string,
): string | null {
  if (reason == null) return 'Choose a reason for marking this by hand';
  if (reason !== 'OTHER') return null;
  const text = reasonText.trim();
  if (text.length === 0) return 'Please say why in a few words';
  if (text.length > MAX_MARK_REASON_TEXT_LENGTH) {
    return `A reason may have at most ${MAX_MARK_REASON_TEXT_LENGTH} characters`;
  }
  return null;
}

/** The `reason` / `reasonText` fields to send: the text only travels with "Other". */
export function markReasonFields(
  reason: ManualMarkReason,
  reasonText: string,
): Pick<SaveAttendanceDayRow, 'reason' | 'reasonText'> {
  return { reason, reasonText: reason === 'OTHER' ? reasonText.trim() : null };
}
