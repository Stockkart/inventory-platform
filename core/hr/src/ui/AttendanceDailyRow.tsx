import { Plus, X } from 'lucide-react';
import {
  Avatar,
  Badge,
  Box,
  Button,
  Icon,
  IconButton,
  Inline,
  Input,
  SegmentedControl,
  Stack,
  Text,
  cn,
  hrChrome,
} from '@inventory-platform/ui-kit';
import {
  AWAY_FROM_SHOP_CHIP,
  BLANK_SESSION,
  DAY_STATUS_LABELS,
  awayLines,
  captureChips,
  daySourceIcon,
  formatMinutes,
  formatSessions,
  formatWorked,
  MAX_ATTENDANCE_NOTE_LENGTH,
  MAX_DAY_SESSIONS,
  isFullDayLeave,
  nextMorningFlags,
  noSessions,
  rowSessions,
  takesNote,
  takesTimes,
  type AttendanceDraft,
  type AttendanceRowResponse,
  type DraftSession,
} from '@inventory-platform/hr/types';
import { AttendanceMark, CaptureSourceIcon } from './AttendanceMark';
import { AttendanceNotePopover } from './AttendanceNotePopover';

/** Segment value that opens the record-leave modal instead of changing the draft. */
export const LEAVE_SEGMENT = 'LEAVE';

const MARK_OPTIONS = [
  { value: 'PRESENT', label: 'P', ariaLabel: 'Present' },
  { value: 'ABSENT', label: 'A', ariaLabel: 'Absent' },
  { value: 'HALF_DAY', label: 'Half-day' },
];
const LEAVE_OPTION = { value: LEAVE_SEGMENT, label: 'Leave' };

/**
 * "8 h 15 min worked · 45 min break taken off", from the server's numbers for the stored day;
 * null when the day has no complete session.
 */
export function workedSummary(row: AttendanceRowResponse): string | null {
  if (row.workedMinutes == null) return null;
  const worked = formatWorked(row.workedMinutes);
  const deducted = row.breakDeductedMinutes
    ? ` · ${formatMinutes(row.breakDeductedMinutes)} break taken off`
    : '';
  return `${worked} worked${deducted}`;
}

interface SessionInputsProps {
  name: string;
  sessions: DraftSession[];
  /** Night hours (employee-shifts S6.5): times before this are the next morning. */
  nextMorningBefore?: string | null;
  onChange: (sessions: DraftSession[]) => void;
}

/** "+1" after a time box whose time is on the next morning of a night shift (S6.3). */
function NextDayTag({ show }: { show: boolean }) {
  return show ? (
    <Text as="span" variant="caption" color="secondary" aria-label="next morning">
      +1
    </Text>
  ) : null;
}

/**
 * In / out boxes, one pair per check-in (R13.6). The first pair keeps the old labels ("In time,
 * Asha"); later ones are numbered. "+" adds a pair after the last, "×" removes one.
 */
function SessionInputs({ name, sessions, nextMorningBefore, onChange }: SessionInputsProps) {
  const set = (i: number, patch: Partial<DraftSession>) =>
    onChange(sessions.map((s, j) => (j === i ? { ...s, ...patch } : s)));
  const many = sessions.length > 1;
  const next = nextMorningFlags(
    sessions.flatMap((s) => [s.in, s.out]),
    nextMorningBefore,
  );
  return (
    <Stack gap="xs">
      {sessions.map((s, i) => {
        const nth = i === 0 ? '' : ` ${i + 1}`;
        const last = i === sessions.length - 1;
        return (
          <Inline key={i} gap="xs" align="center" flexWrap>
            <Input
              type="time"
              aria-label={`In time${nth}, ${name}`}
              className={hrChrome.hrTimeInput}
              value={s.in}
              onChange={(e) => set(i, { in: e.target.value })}
            />
            <NextDayTag show={next[2 * i]} />
            <Input
              type="time"
              aria-label={`Out time${nth}, ${name}`}
              className={hrChrome.hrTimeInput}
              value={s.out}
              onChange={(e) => set(i, { out: e.target.value })}
            />
            <NextDayTag show={next[2 * i + 1]} />
            {many ? (
              <IconButton
                size="sm"
                label={`Remove check-in${nth || ' 1'}, ${name}`}
                className={hrChrome.hrIconButtonSm}
                onClick={() => onChange(sessions.filter((_, j) => j !== i))}
              >
                <Icon icon={X} size="sm" />
              </IconButton>
            ) : null}
            {last && sessions.length < MAX_DAY_SESSIONS ? (
              <IconButton
                size="sm"
                label={`Add another check-in, ${name}`}
                className={hrChrome.hrIconButtonSm}
                onClick={() => onChange([...sessions, { ...BLANK_SESSION }])}
              >
                <Icon icon={Plus} size="sm" />
              </IconButton>
            ) : null}
          </Inline>
        );
      })}
      {nextMorningBefore ? (
        // employee-shifts S6.5: say how an out-time earlier than the in-time is read
        <Text as="span" variant="caption" color="muted">
          Night shift: a time before {nextMorningBefore}, or earlier than the one before it, is the
          next morning.
        </Text>
      ) : null}
    </Stack>
  );
}

export interface AttendanceDailyRowProps {
  row: AttendanceRowResponse;
  draft: AttendanceDraft;
  changed: boolean;
  /** MARK_ATTENDANCE and the month is open. */
  editable: boolean;
  error?: string | null;
  onChange: (draft: AttendanceDraft) => void;
  /** "Leave" was pressed: record leave for this day (never saved as a mark). */
  onLeave: () => void;
}

/**
 * One employee on the daily register (R5.2–R5.7). Run F9: one compact line on wide screens —
 * avatar, name and code/designation with small chips | P / A / Half-day / Leave | in/out times
 * (only for Present and Half-day) | note (popover) and Clear — and two tight lines when the list
 * is narrow (phones). Every check-in pair, the hours worked and, on a day marked by hand, the app
 * punches ("App: 09:02–18:10") are shown in full, never cut off (R15.1–R15.2).
 */
export function AttendanceDailyRow({
  row,
  draft,
  changed,
  editable,
  error,
  onChange,
  onLeave,
}: AttendanceDailyRowProps) {
  const fullDayLeave = isFullDayLeave(row);
  const canEditRow = editable && !fullDayLeave;
  const times = takesTimes(draft.status);
  const derivedOff = row.source === 'WEEK_OFF' || row.source === 'HOLIDAY';
  // A half-day leave already covers half the day, so "Leave" is not offered for the other half.
  const options = row.halfDayLeave ? MARK_OPTIONS : [...MARK_OPTIONS, LEAVE_OPTION];
  const leaveHint = fullDayLeave && editable;
  const meta = [row.code, row.designation].filter(Boolean).join(' · ');
  const stored = formatSessions(rowSessions(row), row.nextMorningBefore);
  const worked = workedSummary(row);
  const readOnlyTimes = [stored || null, worked].filter(Boolean).join(' · ') || '—';
  const appPunches = formatSessions(row.punchSessions, row.nextMorningBefore);
  // Away alerts (away-alerts L4.4): shown, never part of worked time
  const away = awayLines(row);
  const awayText =
    away.length > 0 ? (
      <Stack gap="none">
        {away.map((line) => (
          <Text key={line} as="span" variant="caption" color="muted">
            {line}
          </Text>
        ))}
      </Stack>
    ) : null;

  return (
    <Box className={hrChrome.hrDailyRow} role="listitem" aria-label={row.name}>
      <Box className={hrChrome.hrDailyRowWho}>
        <Avatar name={row.name} size="sm" className={hrChrome.hrDailyRowAvatar} />
        <Box className={hrChrome.hrDailyRowName}>
          <Text as="span" weight="semibold" truncate>
            {row.name}
          </Text>
          <Box as="span" className={hrChrome.hrDailyRowMeta}>
            {/* One icon per day (R8.1–R8.2): hand wins, else the earliest counted punch. */}
            <CaptureSourceIcon source={daySourceIcon(row)} />
            {row.late ? (
              <Badge variant="warning" className={hrChrome.hrChip}>
                Late
              </Badge>
            ) : null}
            {row.lateFromBreak ? (
              <Badge variant="warning" className={hrChrome.hrChip}>
                Late from break
              </Badge>
            ) : null}
            {away.length > 0 ? (
              <Badge variant="warning" className={hrChrome.hrChip}>
                {AWAY_FROM_SHOP_CHIP}
              </Badge>
            ) : null}
            {fullDayLeave ? (
              <Badge variant="info" className={hrChrome.hrChip}>
                On leave
              </Badge>
            ) : null}
            {row.halfDayLeave ? (
              <Badge variant="info" className={hrChrome.hrChip}>
                Half-day leave
              </Badge>
            ) : null}
            {derivedOff && !changed ? (
              <Badge variant="neutral" className={hrChrome.hrChip}>
                {DAY_STATUS_LABELS[row.status]}
              </Badge>
            ) : null}
            {/* Each chip at most once per row (R8.3), `captureChips` dedupes the words. */}
            {captureChips(row).map((chip) => (
              <Badge key={chip} variant="warning" className={hrChrome.hrChip}>
                {chip}
              </Badge>
            ))}
            {/* Today, Attendance app on, paired phone, no punch and no mark yet (R7.7–R7.8). The
                day stays Unmarked; the hint only says the app has not been used yet. */}
            {row.noPunchYet === true ? (
              <Badge variant="neutral" className={hrChrome.hrChip}>
                No punch yet
              </Badge>
            ) : null}
            {changed ? (
              <Badge variant="neutral" className={hrChrome.hrChip}>
                Not saved
              </Badge>
            ) : null}
            {/* Chips first so they are never clipped; the code · designation text shrinks. */}
            {meta ? (
              <Text
                as="span"
                variant="caption"
                color="muted"
                truncate
                className={hrChrome.hrDailyRowMetaText}
              >
                {meta}
              </Text>
            ) : null}
          </Box>
        </Box>
      </Box>

      <Box className={hrChrome.hrDailyRowStatus}>
        {canEditRow ? (
          <SegmentedControl<string>
            size="sm"
            aria-label={`Attendance for ${row.name}`}
            options={options}
            // Week-off, holiday and unmarked days have no pressed segment until one is picked.
            value={draft.status}
            onChange={(v) => {
              if (v === LEAVE_SEGMENT) {
                onLeave();
                return;
              }
              const status = v as AttendanceDraft['status'];
              onChange({
                ...draft,
                status,
                sessions: takesTimes(status) ? draft.sessions : noSessions(),
              });
            }}
          />
        ) : (
          <>
            <AttendanceMark status={row.status} late={row.late} />
            <Text as="span" variant="caption">
              {DAY_STATUS_LABELS[row.status]}
            </Text>
          </>
        )}
      </Box>

      <Box
        className={cn(hrChrome.hrDailyRowControls, leaveHint && hrChrome.hrDailyRowControlsWide)}
      >
        {canEditRow ? (
          // Times only where they mean something: Present and Half-day.
          times || appPunches || awayText ? (
            <Stack gap="xs">
              {times ? (
                <SessionInputs
                  name={row.name}
                  sessions={draft.sessions}
                  nextMorningBefore={row.nextMorningBefore}
                  onChange={(sessions) => onChange({ ...draft, sessions })}
                />
              ) : null}
              {times && worked && !changed ? (
                <Text as="span" variant="caption" color="secondary">
                  {worked}
                </Text>
              ) : null}
              {appPunches ? (
                <Text as="span" variant="caption" color="muted">
                  App: {appPunches}
                </Text>
              ) : null}
              {awayText}
            </Stack>
          ) : null
        ) : leaveHint ? (
          // A sentence, not a value: never truncated; it spans the times and actions columns.
          <Text as="span" variant="caption" color="secondary">
            Change or cancel the leave on the Leave page.
          </Text>
        ) : (
          // Times wrap instead of being cut off; only the note may be shortened.
          <Stack gap="xs">
            <Text as="span" variant="caption" color="secondary">
              {readOnlyTimes}
            </Text>
            {appPunches ? (
              <Text as="span" variant="caption" color="muted">
                App: {appPunches}
              </Text>
            ) : null}
            {awayText}
            {row.note ? (
              <Text as="span" variant="caption" color="muted" truncate>
                {row.note}
              </Text>
            ) : null}
          </Stack>
        )}
      </Box>

      <Box className={hrChrome.hrDailyRowActions}>
        {canEditRow && takesNote(draft.status) ? (
          <AttendanceNotePopover
            name={row.name}
            value={draft.note}
            maxLength={MAX_ATTENDANCE_NOTE_LENGTH}
            onChange={(note) => onChange({ ...draft, note })}
          />
        ) : null}
        {/* Only a stored mark can be cleared; the day then falls back to week-off, holiday or
            unmarked. */}
        {canEditRow && row.source === 'MARK' && draft.status !== 'UNMARKED' ? (
          <Button
            type="button"
            size="sm"
            variant="ghost"
            aria-label={`Clear mark for ${row.name}`}
            onClick={() => onChange({ status: 'UNMARKED', sessions: noSessions(), note: '' })}
          >
            Clear
          </Button>
        ) : null}
      </Box>

      {error ? (
        <Text variant="caption" color="danger" role="alert" className={hrChrome.hrDailyRowError}>
          {error}
        </Text>
      ) : null}
    </Box>
  );
}
