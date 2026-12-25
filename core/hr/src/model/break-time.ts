import {
  MAX_BREAK_BUFFER_MINUTES,
  MAX_BREAK_MINUTES,
  MIN_BREAK_MINUTES,
  type BreakTimeChange,
} from './settings.types';

/*
 * The daily break (team-app-fixes R14.1) as typed in HR settings and on the employee form.
 * Client copy of the backend `HrSettingsValidator` / `EmployeeValidator` break rules and
 * messages, so the form can say what is wrong before the round trip; the server re-checks.
 */

const TIME = /^([01][0-9]|2[0-3]):[0-5][0-9]$/;
const WHOLE = /^\d{1,3}$/;

/** Strings as typed; '' = not given. */
export interface BreakDraft {
  breakStart: string;
  breakMinutes: string;
  breakBufferMinutes: string;
}

export const NO_BREAK: BreakDraft = { breakStart: '', breakMinutes: '', breakBufferMinutes: '' };

interface StoredBreak {
  breakStart?: string | null;
  breakMinutes?: number | null;
  breakBufferMinutes?: number | null;
}

export function breakDraftFrom(stored: StoredBreak): BreakDraft {
  return {
    breakStart: stored.breakStart ?? '',
    breakMinutes: stored.breakMinutes != null ? String(stored.breakMinutes) : '',
    breakBufferMinutes: stored.breakBufferMinutes != null ? String(stored.breakBufferMinutes) : '',
  };
}

/** No field filled in: no break. */
export function isNoBreak(d: BreakDraft): boolean {
  return !d.breakStart.trim() && !d.breakMinutes.trim() && !d.breakBufferMinutes.trim();
}

function wholeIn(text: string, min: number, max: number): number | null {
  const t = text.trim();
  if (!WHOLE.test(t)) return null;
  const n = Number(t);
  return n >= min && n <= max ? n : null;
}

const LENGTH_MESSAGE = `Break length must be between ${MIN_BREAK_MINUTES} and ${MAX_BREAK_MINUTES} minutes`;
const BUFFER_MESSAGE = `Break buffer must be between 0 and ${MAX_BREAK_BUFFER_MINUTES} minutes`;

/** Start + length + buffer must end before midnight (no overnight break). */
function endsBeforeMidnight(start: string, minutes: number, buffer: number): boolean {
  const [h, m] = start.split(':').map(Number);
  return h * 60 + m + minutes + buffer < 24 * 60;
}

/** The shop's break (HR settings): all empty = no break, else start and length are both needed. */
export function validateShopBreak(d: BreakDraft): string | null {
  if (isNoBreak(d)) return null;
  const start = d.breakStart.trim();
  const hasLength = d.breakMinutes.trim() !== '';
  if (!start && !hasLength) return 'Set the break start and length before the buffer';
  if (!TIME.test(start)) return 'Break start must be a time like 13:00';
  const minutes = wholeIn(d.breakMinutes, MIN_BREAK_MINUTES, MAX_BREAK_MINUTES);
  if (minutes == null) return LENGTH_MESSAGE;
  const buffer = d.breakBufferMinutes.trim()
    ? wholeIn(d.breakBufferMinutes, 0, MAX_BREAK_BUFFER_MINUTES)
    : 0;
  if (buffer == null) return BUFFER_MESSAGE;
  if (!endsBeforeMidnight(start, minutes, buffer)) {
    return 'The break and its buffer must end before midnight';
  }
  return null;
}

/**
 * An employee's own break: each field on its own overrides the shop's (empty = the shop's). The
 * check against the shop's break (start and length on either side, before midnight) is the
 * server's, which knows the shop's current values.
 */
export function validateOwnBreak(d: BreakDraft): string | null {
  if (d.breakStart.trim() && !TIME.test(d.breakStart.trim())) {
    return 'Own break start must be a time like 13:00';
  }
  if (
    d.breakMinutes.trim() &&
    wholeIn(d.breakMinutes, MIN_BREAK_MINUTES, MAX_BREAK_MINUTES) == null
  ) {
    return LENGTH_MESSAGE;
  }
  if (
    d.breakBufferMinutes.trim() &&
    wholeIn(d.breakBufferMinutes, 0, MAX_BREAK_BUFFER_MINUTES) == null
  ) {
    return BUFFER_MESSAGE;
  }
  return null;
}

/** The three values to send; null = not given. Call after validation. */
export function breakValues(d: BreakDraft): Required<BreakTimeChange> {
  const n = (t: string) => (t.trim() ? Number(t.trim()) : null);
  return {
    breakStart: d.breakStart.trim() || null,
    breakMinutes: n(d.breakMinutes),
    breakBufferMinutes: n(d.breakBufferMinutes),
  };
}

/** `breakTime` for `PUT /hr/settings`, replaced as a whole: `{}` turns the break off. */
export function breakTimeChange(d: BreakDraft): BreakTimeChange {
  return isNoBreak(d) ? {} : breakValues(d);
}

/** The typed break is the stored one (a missing buffer on a set break counts as 0). */
export function sameBreak(d: BreakDraft, stored: StoredBreak): boolean {
  const typed = breakTimeChange(d);
  const was = breakTimeChange(breakDraftFrom(stored));
  const buffer = (c: BreakTimeChange) => (c.breakStart ? c.breakBufferMinutes ?? 0 : null);
  return (
    (typed.breakStart ?? null) === (was.breakStart ?? null) &&
    (typed.breakMinutes ?? null) === (was.breakMinutes ?? null) &&
    buffer(typed) === buffer(was)
  );
}
