import { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Card,
  CardBody,
  FormField,
  FormRow,
  Inline,
  Input,
  MonthPicker,
  SegmentedControl,
  Stack,
  Switch,
  Text,
  hrChrome,
} from '@inventory-platform/ui-kit';
import { useNotify } from '@inventory-platform/session';
import {
  DAY_LABELS,
  DAYS_OF_WEEK,
  DEFAULT_LOCK_REMINDER_DAYS,
  DEFAULT_REVIEW_DAYS,
  LEAVE_YEAR_LABELS,
  MAX_BREAK_BUFFER_MINUTES,
  MAX_BREAK_MINUTES,
  MIN_BREAK_MINUTES,
  NO_BREAK,
  MAX_LOCK_REMINDER_DAYS,
  MAX_REVIEW_DAYS,
  PER_DAY_BASIS_LABELS,
  breakDraftFrom,
  breakTimeChange,
  currentMonth,
  cycleRange,
  cycleTimeline,
  formatDateRange,
  formatDayShort,
  formatMonth,
  isNoBreak,
  salaryPeriodOf,
  sameBreak,
  validateShopBreak,
  type BreakDraft,
  type CycleTimeline,
  type DayOfWeek,
  type HrSettingsResponse,
  type LeaveYearStartMonth,
  type PerDayBasis,
  type UpdateHrSettingsRequest,
} from '@inventory-platform/hr/types';
import { useUpdateHrSettingsMutation } from '../queries/hooks';

const TIME = /^([01][0-9]|2[0-3]):[0-5][0-9]$/;
/** Backend default weekly off (R2.2). */
const DEFAULT_WEEKLY_OFF: readonly DayOfWeek[] = ['SUNDAY'];

interface SettingsDraft {
  weeklyOffDays: DayOfWeek[];
  weeklyOffFrom: string;
  workStart: string;
  workEnd: string;
  graceMinutes: string;
  /** The daily break (R14.1); all empty = no break. */
  break: BreakDraft;
  halfDayBelowHours: string;
  overtimeEnabled: boolean;
  overtimeMultiplier: string;
  perDayBasis: PerDayBasis;
  leaveYearStartMonth: LeaveYearStartMonth;
  payCycleStartDay: string;
  lockReminderDays: string;
  reviewDays: string;
}

function draftFrom(s: HrSettingsResponse): SettingsDraft {
  return {
    weeklyOffDays: [...(s.currentWeeklyOffDays ?? DEFAULT_WEEKLY_OFF)],
    weeklyOffFrom: currentMonth(),
    workStart: s.workStart ?? '09:00',
    workEnd: s.workEnd ?? '21:00',
    graceMinutes: String(s.graceMinutes ?? 15),
    break: breakDraftFrom(s),
    halfDayBelowHours: String(s.halfDayBelowHours ?? 4),
    overtimeEnabled: s.overtimeEnabled ?? false,
    overtimeMultiplier: String(s.overtimeMultiplier ?? 1.5),
    perDayBasis: s.perDayBasis ?? 'CALENDAR_DAYS',
    leaveYearStartMonth: s.leaveYearStartMonth ?? 'JANUARY',
    payCycleStartDay: String(s.payCycleStartDay ?? 1),
    lockReminderDays: String(s.lockReminderDays ?? DEFAULT_LOCK_REMINDER_DAYS),
    reviewDays: String(s.reviewDays ?? DEFAULT_REVIEW_DAYS),
  };
}

function sameDays(a: readonly DayOfWeek[], b: readonly DayOfWeek[]) {
  return a.length === b.length && a.every((d) => b.includes(d));
}

/** Same limits and messages as the backend `HrSettingsValidator`. */
function validate(d: SettingsDraft): string | null {
  if (d.weeklyOffDays.length === 0) return 'Choose at least one weekly off day';
  if (d.weeklyOffDays.length === 7) return 'At least one day of the week must be a working day';
  if (!TIME.test(d.workStart)) return 'Work start must be a time like 09:00';
  if (!TIME.test(d.workEnd)) return 'Work end must be a time like 21:00';
  if (d.workStart >= d.workEnd) return 'Work start must be before work end (no overnight hours)';
  const grace = Number(d.graceMinutes);
  if (!Number.isInteger(grace) || grace < 0 || grace > 240) {
    return 'Grace minutes must be between 0 and 240';
  }
  const breakProblem = validateShopBreak(d.break);
  if (breakProblem) return breakProblem;
  const half = Number(d.halfDayBelowHours);
  if (!d.halfDayBelowHours.trim() || !Number.isFinite(half) || half <= 0 || half >= 24) {
    return 'Half-day hours must be more than 0 and less than 24';
  }
  const mult = Number(d.overtimeMultiplier);
  if (!d.overtimeMultiplier.trim() || !Number.isFinite(mult) || mult < 1 || mult > 5) {
    return 'Overtime multiplier must be between 1 and 5';
  }
  if (cycleStartDay(d.payCycleStartDay) == null) {
    return 'Salary month start day must be a whole number from 1 to 28';
  }
  if (wholeDays(d.lockReminderDays, 0, MAX_LOCK_REMINDER_DAYS) == null) {
    return `The reminder must be from 0 to ${MAX_LOCK_REMINDER_DAYS} days before attendance closes`;
  }
  if (wholeDays(d.reviewDays, 1, MAX_REVIEW_DAYS) == null) {
    return `The payroll review must take from 1 to ${MAX_REVIEW_DAYS} days`;
  }
  return null;
}

/** A whole number of days typed in the form, within `min`–`max`; null otherwise. */
function wholeDays(text: string, min: number, max: number): number | null {
  if (!/^\d{1,2}$/.test(text.trim())) return null;
  const n = Number(text);
  return n >= min && n <= max ? n : null;
}

/** Salary month start day typed in the form; null = not a whole number from 1 to 28. */
function cycleStartDay(text: string): number | null {
  if (!/^\d{1,2}$/.test(text.trim())) return null;
  const day = Number(text);
  return day >= 1 && day <= 28 ? day : null;
}

const PER_DAY_OPTIONS = (Object.keys(PER_DAY_BASIS_LABELS) as PerDayBasis[]).map((value) => ({
  value,
  label: PER_DAY_BASIS_LABELS[value],
}));
const LEAVE_YEAR_OPTIONS = (Object.keys(LEAVE_YEAR_LABELS) as LeaveYearStartMonth[]).map(
  (value) => ({ value, label: LEAVE_YEAR_LABELS[value] }),
);

/**
 * "Attendance closes at the end of Mon, 28 Dec. Reminder on Sat, 26 Dec. Submit payroll by Thu,
 * 31 Dec." From then on only people who run payroll can change that month (payroll-cycle P1.2).
 */
export function cycleSentence(t: CycleTimeline): string {
  return [
    `Attendance closes at the end of ${formatDayShort(t.closesOn)}.`,
    t.remindOn ? `Reminder on ${formatDayShort(t.remindOn)}.` : 'No reminder.',
    `Submit payroll by ${formatDayShort(t.reviewBy)}.`,
    'After the close, only people who run payroll can change that month.',
  ].join(' ');
}

interface DaysFieldProps {
  id: string;
  label: string;
  hint: string;
  value: string;
  min: number;
  max: number;
  disabled: boolean;
  onChange: (value: string) => void;
}

/** A small whole-days field with − / + steppers, like the salary month start day. */
function DaysField({ id, label, hint, value, min, max, disabled, onChange }: DaysFieldProps) {
  const n = wholeDays(value, min, max);
  const step = (by: number) => onChange(String(Math.min(max, Math.max(min, (n ?? min) + by))));
  return (
    <FormField label={label} id={id} hint={hint}>
      <Inline gap="xs" align="center">
        <Button
          type="button"
          size="sm"
          variant="outline"
          aria-label={`${label}: one day less`}
          disabled={disabled || (n ?? min) <= min}
          onClick={() => step(-1)}
        >
          −
        </Button>
        <Input
          id={id}
          type="text"
          inputMode="numeric"
          maxLength={2}
          className={hrChrome.hrDayInput}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          disabled={disabled}
          aria-invalid={n == null}
        />
        <Button
          type="button"
          size="sm"
          variant="outline"
          aria-label={`${label}: one day more`}
          disabled={disabled || (n ?? min) >= max}
          onClick={() => step(1)}
        >
          +
        </Button>
      </Inline>
    </FormField>
  );
}

/** Which working rules a card shows (one per HR settings tab). */
export type HrSettingsPart = 'attendance' | 'leave' | 'payroll';

const PART_TEXT: Record<HrSettingsPart, { title: string; lead: string; save: string }> = {
  attendance: {
    title: 'Shop days and hours',
    lead: 'Weekly off days, opening hours, late marks, half days and the break.',
    save: 'Save days and hours',
  },
  leave: {
    title: 'Leave year',
    lead: 'When each year of leave balances starts.',
    save: 'Save leave year',
  },
  payroll: {
    title: 'Pay rules',
    lead: "Overtime, a day's pay, the salary month, the reminder and the payroll review.",
    save: 'Save pay rules',
  },
};

export interface HrSettingsFormProps {
  settings: HrSettingsResponse;
  readOnly: boolean;
  /** The fields this card shows. Saving sends the stored values for the rest. */
  part: HrSettingsPart;
}

/**
 * Working rules of the shop (R2), one part per HR settings tab: days and hours (attendance),
 * the leave year (leave), or overtime, pay basis and the salary month (payroll).
 */
export function HrSettingsForm({ settings, readOnly, part }: HrSettingsFormProps) {
  const [draft, setDraft] = useState<SettingsDraft>(() => draftFrom(settings));
  const [error, setError] = useState<string | null>(null);
  const save = useUpdateHrSettingsMutation();

  // A save (or another tab's save) brings a new revision: start again from the server copy.
  useEffect(() => {
    setDraft(draftFrom(settings));
  }, [settings]);

  const savedDays = useMemo(
    () => settings.currentWeeklyOffDays ?? DEFAULT_WEEKLY_OFF,
    [settings.currentWeeklyOffDays],
  );
  const weeklyOffChanged = !sameDays(draft.weeklyOffDays, savedDays);
  const savedLeaveYear = settings.leaveYearStartMonth ?? 'JANUARY';
  const leaveYearChanged = settings.saved && draft.leaveYearStartMonth !== savedLeaveYear;
  const disabled = readOnly || save.isPending;
  const startDay = cycleStartDay(draft.payCycleStartDay);
  const thisCycle = startDay == null ? null : cycleRange(currentMonth(), startDay);
  const stepDay = (by: number) =>
    set('payCycleStartDay', String(Math.min(28, Math.max(1, (startDay ?? 1) + by))));
  const remindDays = wholeDays(draft.lockReminderDays, 0, MAX_LOCK_REMINDER_DAYS);
  const reviewDays = wholeDays(draft.reviewDays, 1, MAX_REVIEW_DAYS);
  const timeline =
    startDay == null || remindDays == null || reviewDays == null
      ? null
      : cycleTimeline(salaryPeriodOf(startDay), startDay, remindDays, reviewDays);

  const set = <K extends keyof SettingsDraft>(key: K, value: SettingsDraft[K]) =>
    setDraft((d) => ({ ...d, [key]: value }));
  const setBreak = (patch: Partial<BreakDraft>) =>
    setDraft((d) => ({ ...d, break: { ...d.break, ...patch } }));

  const toggleDay = (day: DayOfWeek) =>
    set(
      'weeklyOffDays',
      draft.weeklyOffDays.includes(day)
        ? draft.weeklyOffDays.filter((d) => d !== day)
        : DAYS_OF_WEEK.filter((d) => d === day || draft.weeklyOffDays.includes(d)),
    );

  const handleSave = () => {
    const problem = validate(draft);
    setError(problem);
    if (problem) return;
    const body: UpdateHrSettingsRequest = {
      // Only send weekly off when it changed: every change adds a dated schedule entry.
      weeklyOff: weeklyOffChanged
        ? { effectiveFrom: draft.weeklyOffFrom, days: draft.weeklyOffDays }
        : null,
      workStart: draft.workStart,
      workEnd: draft.workEnd,
      graceMinutes: Number(draft.graceMinutes),
      // Replaced as a whole, so only sent when it changed; `{}` turns the break off.
      breakTime: sameBreak(draft.break, settings) ? null : breakTimeChange(draft.break),
      halfDayBelowHours: Number(draft.halfDayBelowHours),
      overtimeEnabled: draft.overtimeEnabled,
      overtimeMultiplier: Number(draft.overtimeMultiplier),
      perDayBasis: draft.perDayBasis,
      leaveYearStartMonth: draft.leaveYearStartMonth,
      payCycleStartDay: cycleStartDay(draft.payCycleStartDay),
      lockReminderDays: remindDays,
      reviewDays,
      // null on the very first save; afterwards the server rejects a stale copy with 409.
      revision: settings.revision ?? null,
    };
    save.mutate(body, {
      onSuccess: () => useNotify.success('HR settings saved'),
      onError: (err) => useNotify.error(err.message || 'Could not save HR settings'),
    });
  };

  return (
    <Card>
      <CardBody>
        <Stack gap="md">
          <Stack gap="xs">
            <Text variant="heading4" as="h3">
              {PART_TEXT[part].title}
            </Text>
            <Text variant="caption" color="muted">
              {PART_TEXT[part].lead}
            </Text>
          </Stack>

          {part === 'attendance' ? (
            <>
              <Stack gap="xs">
                <Text variant="label" as="span" id="hr-weekly-off-label">
                  Weekly off days
                </Text>
                <Inline gap="xs" flexWrap role="group" aria-labelledby="hr-weekly-off-label">
                  {DAYS_OF_WEEK.map((day) => {
                    const on = draft.weeklyOffDays.includes(day);
                    return (
                      <Button
                        key={day}
                        type="button"
                        size="sm"
                        variant={on ? 'solid' : 'outline'}
                        aria-pressed={on}
                        aria-label={DAY_LABELS[day].long}
                        disabled={disabled}
                        onClick={() => toggleDay(day)}
                      >
                        {DAY_LABELS[day].short}
                      </Button>
                    );
                  })}
                </Inline>
                {weeklyOffChanged && !readOnly ? (
                  <Stack gap="xs">
                    <MonthPicker
                      label="New weekly off applies from"
                      value={draft.weeklyOffFrom}
                      min={currentMonth()}
                      onChange={(v) => set('weeklyOffFrom', v)}
                      disabled={disabled}
                    />
                    <Text variant="caption" color="muted">
                      Months before {formatMonth(draft.weeklyOffFrom)} keep the old weekly off days.
                    </Text>
                  </Stack>
                ) : null}
              </Stack>

              <FormRow>
                <FormField label="Shop opens at" id="hr-work-start">
                  <Input
                    id="hr-work-start"
                    type="time"
                    value={draft.workStart}
                    onChange={(e) => set('workStart', e.target.value)}
                    disabled={disabled}
                  />
                </FormField>
                <FormField label="Shop closes at" id="hr-work-end">
                  <Input
                    id="hr-work-end"
                    type="time"
                    value={draft.workEnd}
                    onChange={(e) => set('workEnd', e.target.value)}
                    disabled={disabled}
                  />
                </FormField>
              </FormRow>

              <FormRow>
                <FormField
                  label="Late after (grace minutes)"
                  id="hr-grace"
                  hint="Someone who comes in later than opening time plus these minutes is marked late."
                >
                  <Input
                    id="hr-grace"
                    type="number"
                    inputMode="numeric"
                    min={0}
                    max={240}
                    value={draft.graceMinutes}
                    onChange={(e) => set('graceMinutes', e.target.value)}
                    disabled={disabled}
                  />
                </FormField>
                <FormField
                  label="Half-day if worked less than (hours)"
                  id="hr-half-day"
                  hint="Days with fewer worked hours count as a half-day."
                >
                  <Input
                    id="hr-half-day"
                    type="number"
                    inputMode="decimal"
                    min={0.5}
                    max={23.5}
                    step={0.5}
                    value={draft.halfDayBelowHours}
                    onChange={(e) => set('halfDayBelowHours', e.target.value)}
                    disabled={disabled}
                  />
                </FormField>
              </FormRow>

              <Box border rounded="md" padding="md">
                <Stack gap="sm" as="section" aria-labelledby="hr-break-title">
                  <Inline gap="sm" justify="between" align="center" flexWrap>
                    <Text variant="label" as="h4" id="hr-break-title">
                      Break
                    </Text>
                    {!isNoBreak(draft.break) && !readOnly ? (
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        disabled={disabled}
                        onClick={() => set('break', { ...NO_BREAK })}
                      >
                        No break
                      </Button>
                    ) : null}
                  </Inline>
                  <Text variant="caption" color="muted">
                    Leave empty for no break. When someone does not check out for the break, its
                    length is taken off their hours. Coming back later than the break end plus the
                    buffer shows "Late from break" (pay does not change).
                  </Text>
                  <FormRow>
                    <FormField label="Break starts at" id="hr-break-start">
                      <Input
                        id="hr-break-start"
                        type="time"
                        value={draft.break.breakStart}
                        onChange={(e) => setBreak({ breakStart: e.target.value })}
                        disabled={disabled}
                      />
                    </FormField>
                    <FormField
                      label="Break length (minutes)"
                      id="hr-break-minutes"
                      hint={`${MIN_BREAK_MINUTES} to ${MAX_BREAK_MINUTES} minutes.`}
                    >
                      <Input
                        id="hr-break-minutes"
                        type="number"
                        inputMode="numeric"
                        min={MIN_BREAK_MINUTES}
                        max={MAX_BREAK_MINUTES}
                        value={draft.break.breakMinutes}
                        onChange={(e) => setBreak({ breakMinutes: e.target.value })}
                        disabled={disabled}
                      />
                    </FormField>
                  </FormRow>
                  <FormRow>
                    <FormField
                      label="Buffer (minutes)"
                      id="hr-break-buffer"
                      hint="Extra minutes allowed after the break before it counts as late. Empty = 0."
                    >
                      <Input
                        id="hr-break-buffer"
                        type="number"
                        inputMode="numeric"
                        min={0}
                        max={MAX_BREAK_BUFFER_MINUTES}
                        value={draft.break.breakBufferMinutes}
                        onChange={(e) => setBreak({ breakBufferMinutes: e.target.value })}
                        disabled={disabled}
                      />
                    </FormField>
                  </FormRow>
                </Stack>
              </Box>
            </>
          ) : null}

          {part === 'payroll' ? (
            <>
              <Stack gap="xs">
                <Switch
                  label="Pay overtime"
                  checked={draft.overtimeEnabled}
                  onChange={(e) => set('overtimeEnabled', e.target.checked)}
                  disabled={disabled}
                />
                {draft.overtimeEnabled ? (
                  <FormField
                    label="Overtime pay rate (times normal pay)"
                    id="hr-ot-multiplier"
                    hint="For example 1.5 pays one and a half times the normal hourly pay."
                  >
                    <Input
                      id="hr-ot-multiplier"
                      type="number"
                      inputMode="decimal"
                      min={1}
                      max={5}
                      step={0.25}
                      value={draft.overtimeMultiplier}
                      onChange={(e) => set('overtimeMultiplier', e.target.value)}
                      disabled={disabled}
                    />
                  </FormField>
                ) : null}
              </Stack>

              <Stack gap="xs">
                <Text variant="label" as="span">
                  A day&apos;s pay for monthly salaries is the salary divided by
                </Text>
                <SegmentedControl
                  aria-label="Per-day pay basis"
                  value={draft.perDayBasis}
                  options={PER_DAY_OPTIONS}
                  onChange={(v) => set('perDayBasis', v)}
                  disabled={disabled}
                />
              </Stack>
            </>
          ) : null}

          {part === 'leave' ? (
            <Stack gap="xs">
              <Text variant="label" as="span">
                Leave year starts in
              </Text>
              <SegmentedControl
                aria-label="Leave year starts in"
                value={draft.leaveYearStartMonth}
                options={LEAVE_YEAR_OPTIONS}
                onChange={(v) => set('leaveYearStartMonth', v)}
                disabled={disabled}
              />
              {leaveYearChanged ? (
                <Alert variant="warning">
                  Changing the start of the leave year moves every employee&apos;s leave balance to
                  the new year. Balances are worked out again from{' '}
                  {LEAVE_YEAR_LABELS[draft.leaveYearStartMonth]}; leave already taken is not lost.
                </Alert>
              ) : null}
            </Stack>
          ) : null}

          {part === 'payroll' ? (
            <>
              <FormField
                label="Salary month starts on day"
                id="hr-pay-cycle-start"
                hint="1 = calendar month. Example: 26 means the October salary covers 26 Sep – 25 Oct, and you can pay it from 26 Oct."
              >
                <Inline gap="xs" align="center">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    aria-label="Start one day earlier"
                    disabled={disabled || (startDay ?? 1) <= 1}
                    onClick={() => stepDay(-1)}
                  >
                    −
                  </Button>
                  <Input
                    id="hr-pay-cycle-start"
                    type="text"
                    inputMode="numeric"
                    maxLength={2}
                    className={hrChrome.hrDayInput}
                    value={draft.payCycleStartDay}
                    onChange={(e) => set('payCycleStartDay', e.target.value)}
                    disabled={disabled}
                    aria-invalid={startDay == null}
                  />
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    aria-label="Start one day later"
                    disabled={disabled || (startDay ?? 1) >= 28}
                    onClick={() => stepDay(1)}
                  >
                    +
                  </Button>
                </Inline>
              </FormField>
              <Text variant="caption" color="secondary" role="status">
                {thisCycle
                  ? `This month's salary: ${formatDateRange(thisCycle.from, thisCycle.to)}`
                  : 'Enter a day from 1 to 28.'}
              </Text>

              <Inline gap="lg" flexWrap align="start">
                <DaysField
                  id="hr-lock-reminder"
                  label="Remind before attendance closes"
                  hint="Days before the salary month ends. 0 = no reminder."
                  value={draft.lockReminderDays}
                  min={0}
                  max={MAX_LOCK_REMINDER_DAYS}
                  disabled={disabled}
                  onChange={(v) => set('lockReminderDays', v)}
                />
                <DaysField
                  id="hr-review-days"
                  label="Payroll review window"
                  hint="Days after attendance closes to check and submit payroll."
                  value={draft.reviewDays}
                  min={1}
                  max={MAX_REVIEW_DAYS}
                  disabled={disabled}
                  onChange={(v) => set('reviewDays', v)}
                />
              </Inline>
              <Text
                variant="caption"
                color="secondary"
                role="status"
                data-testid="hr-cycle-sentence"
              >
                {timeline ? cycleSentence(timeline) : 'Enter whole days within the limits.'}
              </Text>
            </>
          ) : null}

          {error ? <Alert variant="danger">{error}</Alert> : null}

          {readOnly ? null : (
            <Inline gap="sm" justify="end">
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setDraft(draftFrom(settings));
                  setError(null);
                }}
                disabled={save.isPending}
              >
                Undo changes
              </Button>
              <Button type="button" variant="solid" onClick={handleSave} loading={save.isPending}>
                {PART_TEXT[part].save}
              </Button>
            </Inline>
          )}
        </Stack>
      </CardBody>
    </Card>
  );
}
