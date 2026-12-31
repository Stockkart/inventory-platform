import type { PayType } from './employee.types';

const INR = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 2,
});

/** ₹ amount in Indian grouping (₹1,23,456.50); `—` when unknown. */
export function formatInr(amount: number | null | undefined): string {
  return amount == null ? '—' : INR.format(amount);
}

/** "₹14,500 a month" / "₹600 a day" / "₹3,60,000 a year". */
export function formatPay(payType: PayType | null | undefined, amount: number | null | undefined) {
  if (amount == null) return '—';
  const per = payType === 'DAILY' ? 'a day' : payType === 'ANNUAL' ? 'a year' : 'a month';
  return `${formatInr(amount)} ${per}`;
}

const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

/** `2026-04` → "April 2026"; anything else is returned unchanged. */
export function formatMonth(period: string | null | undefined): string {
  if (!period) return '—';
  const m = /^(\d{4})-(\d{2})$/.exec(period);
  if (!m) return period;
  return `${MONTH_NAMES[Number(m[2]) - 1] ?? m[2]} ${m[1]}`;
}

/** `2026-04-09` → "9 Apr 2026" (parsed as a calendar date, never shifted by time zone). */
export function formatDate(date: string | null | undefined): string {
  if (!date) return '—';
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  if (!m) return date;
  const month = MONTH_NAMES[Number(m[2]) - 1]?.slice(0, 3) ?? m[2];
  return `${Number(m[3])} ${month} ${m[1]}`;
}

function iso(y: number, m: number, d: number): string {
  return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

/**
 * Dates a salary month covers, mirroring the backend: start day 1 (or none) = the calendar month;
 * start day d > 1 = day d of the previous month to day d − 1 of `period`'s month. `period` is
 * `YYYY-MM`, start day 1–28 (out-of-range values count as 1).
 */
export function cycleRange(
  period: string,
  startDay: number | null | undefined,
): { from: string; to: string } {
  const [y, m] = period.split('-').map(Number);
  const day =
    startDay && Number.isInteger(startDay) && startDay >= 2 && startDay <= 28 ? startDay : 1;
  if (day === 1) {
    // Day 0 of the next month = last day of this one (UTC: no time-zone shift).
    const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
    return { from: iso(y, m, 1), to: iso(y, m, last) };
  }
  const prevY = m === 1 ? y - 1 : y;
  const prevM = m === 1 ? 12 : m - 1;
  return { from: iso(prevY, prevM, day), to: iso(y, m, day - 1) };
}

/** `2026-09-26` → "26 Sep" (formatDate without the year). */
function formatDayMonth(date: string): string {
  return formatDate(date).replace(/ \d{4}$/, '');
}

/** "26 Sep – 25 Oct". */
export function formatDateRange(from: string, to: string): string {
  return `${formatDayMonth(from)} – ${formatDayMonth(to)}`;
}

/** Salary period of a run, line or payslip; old data without dates = the calendar month. */
export function salaryRange(item: {
  period: string;
  fromDate?: string | null;
  toDate?: string | null;
}): { from: string; to: string } {
  return item.fromDate && item.toDate
    ? { from: item.fromDate, to: item.toDate }
    : cycleRange(item.period, 1);
}

/** "October 2026 · 26 Sep – 25 Oct" (calendar month when the item has no dates). */
export function formatSalaryPeriod(item: {
  period: string;
  fromDate?: string | null;
  toDate?: string | null;
}): string {
  const { from, to } = salaryRange(item);
  return `${formatMonth(item.period)} · ${formatDateRange(from, to)}`;
}

/** Today's local date as `yyyy-MM-dd`. */
export function todayIso(now: Date = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Whether a month-register cell is shown blank ("not yet"): the server flags the day as after
 * today (run B6) and nothing is resolved for it. A future holiday, leave or week-off still shows
 * its status. Run F7 worked "future" out client-side; run F8 uses the server flag instead.
 */
export function isBlankFutureCell(cell: { status: string; future?: boolean | null }): boolean {
  return cell.future === true && cell.status === 'UNMARKED';
}

/**
 * Salary month (`YYYY-MM`) that `today` falls in, mirroring the backend: start day d > 1 and
 * today's day >= d = next month (the period is named after the month it ends in), else this month.
 */
export function salaryPeriodOf(
  startDay: number | null | undefined,
  now: Date = new Date(),
): string {
  const day =
    startDay && Number.isInteger(startDay) && startDay >= 2 && startDay <= 28 ? startDay : 1;
  const y = now.getFullYear();
  const m = now.getMonth() + 1;
  if (day > 1 && now.getDate() >= day) {
    return m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, '0')}`;
  }
  return `${y}-${String(m).padStart(2, '0')}`;
}

/**
 * "Joined 3 Oct" / "Left 20 Oct" when the employee's join or exit date falls inside the line's
 * salary period (old lines without dates = the calendar month).
 */
export function lineEmploymentChanges(line: {
  period: string;
  fromDate?: string | null;
  toDate?: string | null;
  employeeSnapshot?: { joinDate?: string | null; exitDate?: string | null } | null;
}): { kind: 'JOINED' | 'LEFT'; label: string }[] {
  const { from, to } = salaryRange(line);
  const inside = (d: string | null | undefined): d is string => !!d && d >= from && d <= to;
  const out: { kind: 'JOINED' | 'LEFT'; label: string }[] = [];
  const snap = line.employeeSnapshot;
  if (inside(snap?.joinDate))
    out.push({ kind: 'JOINED', label: `Joined ${formatDayMonth(snap.joinDate)}` });
  if (inside(snap?.exitDate))
    out.push({ kind: 'LEFT', label: `Left ${formatDayMonth(snap.exitDate)}` });
  return out;
}

/** This month as `YYYY-MM`. */
export function currentMonth(now: Date = new Date()): string {
  return todayIso(now).slice(0, 7);
}

const WEEKDAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/** `2026-10-06` → "Mon, 6 Oct" (calendar date, never shifted by time zone). */
export function formatDayShort(date: string | null | undefined): string {
  if (!date) return '—';
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  if (!m) return date;
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const d = Number(m[3]);
  // UTC keeps the weekday right whatever the browser's time zone is.
  const weekday = WEEKDAY_SHORT[new Date(Date.UTC(y, mo - 1, d)).getUTCDay()];
  return `${weekday}, ${d} ${MONTH_NAMES[mo - 1]?.slice(0, 3) ?? m[2]}`;
}

/** "Mon, 6 Oct" for one day, "Mon, 6 Oct – Wed, 8 Oct" for a range. */
export function formatDayRange(from: string, to: string): string {
  return from === to ? formatDayShort(from) : `${formatDayShort(from)} – ${formatDayShort(to)}`;
}

/** Day counts with halves: 1 → "1 day", 1.5 → "1.5 days"; `null` → "No limit". */
export function formatDays(days: number | null | undefined): string {
  if (days == null) return 'No limit';
  const n = Number.isInteger(days) ? String(days) : days.toFixed(1);
  return `${n} day${days === 1 ? '' : 's'}`;
}

/** 510 → "8 h 30 min"; 0/null → "—". */
export function formatMinutes(minutes: number | null | undefined): string {
  if (!minutes) return '—';
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h === 0) return `${m} min`;
  return m === 0 ? `${h} h` : `${h} h ${m} min`;
}

/** Worked time of a day: 495 → "8 h 15 min", 0 → "0 min" (`formatMinutes` reads 0 as "—"). */
export function formatWorked(minutes: number): string {
  return minutes > 0 ? formatMinutes(minutes) : '0 min';
}

/**
 * Short hours for tight places (calendar days, register totals): 495 → "8h 15m", 480 → "8h",
 * 45 → "45m", 0 → "0m"; '' when not known.
 */
export function formatHoursShort(minutes: number | null | undefined): string {
  if (minutes == null || !Number.isFinite(minutes)) return '';
  const total = Math.max(0, Math.round(minutes));
  const h = Math.floor(total / 60);
  const m = total % 60;
  if (h === 0) return `${m}m`;
  return m === 0 ? `${h}h` : `${h}h ${m}m`;
}

const DATE_TIME = new Intl.DateTimeFormat('en-IN', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
});

/** ISO instant → "6 Oct 2026, 9:40 am" in the browser's time zone. */
export function formatDateTime(instant: string | null | undefined): string {
  if (!instant) return '—';
  const d = new Date(instant);
  return Number.isNaN(d.getTime()) ? instant : DATE_TIME.format(d);
}

const IST_DATE_TIME = new Intl.DateTimeFormat('en-IN', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
  timeZone: 'Asia/Kolkata',
});

/** ISO instant → "12 May 2026, 2:00 pm" in Indian time, whatever the browser's zone (R4.2). */
export function formatDateTimeIst(instant: string | null | undefined): string {
  if (!instant) return '—';
  const d = new Date(instant);
  return Number.isNaN(d.getTime()) ? instant : IST_DATE_TIME.format(d);
}

const IST_DATE = new Intl.DateTimeFormat('en-CA', {
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  timeZone: 'Asia/Kolkata',
});

/** Today's date in India as `yyyy-MM-dd`, whatever the browser's zone: the API's "today". */
export function todayIst(now: Date = new Date()): string {
  return IST_DATE.format(now);
}

/** ISO instant → "12 May 2026", the calendar day in Indian time; `—` when unknown. */
export function formatInstantDate(instant: string | null | undefined): string {
  if (!instant) return '—';
  const d = new Date(instant);
  // en-CA prints `YYYY-MM-DD`, which `formatDate` already knows how to spell out.
  return Number.isNaN(d.getTime()) ? instant : formatDate(IST_DATE.format(d));
}

/**
 * True when the instant falls on a later calendar day (Indian time) than `workDate`: a night
 * shift's check-out after midnight, shown "06:10 (+1)" (employee-shifts S6.3).
 */
export function isAfterWorkDate(instant: string | null | undefined, workDate: string): boolean {
  if (!instant) return false;
  const d = new Date(instant);
  // en-CA prints `YYYY-MM-DD`, which compares correctly as text.
  return !Number.isNaN(d.getTime()) && IST_DATE.format(d) > workDate;
}

const CLOCK = new Intl.DateTimeFormat('en-GB', {
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
  timeZone: 'Asia/Kolkata',
});

/** "09:12": an `HH:mm[:ss]` time as is, an ISO instant in Indian time; `—` when unknown. */
export function formatClock(value: string | null | undefined): string {
  if (!value) return '—';
  if (/^\d{2}:\d{2}/.test(value)) return value.slice(0, 5);
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? value : CLOCK.format(d);
}
