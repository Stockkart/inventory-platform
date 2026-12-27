import {
  Box,
  CalendarMonthGrid,
  Stack,
  Text,
  VisuallyHidden,
  hrChrome,
} from '@inventory-platform/ui-kit';
import {
  formatDayShort,
  formatHoursShort,
  formatWorked,
  isBlankFutureCell,
  type MonthRegisterRow,
} from '@inventory-platform/hr/types';
import { AttendanceLegend, AttendanceMark } from './AttendanceMark';

export interface AttendanceCalendarProps {
  /** YYYY-MM. */
  period: string;
  /** One employee's row of a month register. */
  row: MonthRegisterRow;
  /** `MonthRegisterResponse.dates`, same order as `row.cells`. */
  dates: readonly string[];
  caption: string;
}

/**
 * One employee's month as a calendar with the month's totals and the colour key (R5.11). Shared by
 * the employee page Attendance tab and My HR.
 */
export function AttendanceCalendar({ period, row, dates, caption }: AttendanceCalendarProps) {
  const t = row.totals;
  return (
    <Stack gap="sm">
      <CalendarMonthGrid
        month={period}
        caption={caption}
        renderDay={(day) => {
          const cell = row.cells[dates.indexOf(day.date)];
          return (
            <Box className={hrChrome.hrCalendarDay}>
              <Text as="span" className={hrChrome.hrCalendarDayNumber} aria-hidden>
                {day.dayOfMonth}
              </Text>
              {cell ? (
                <AttendanceMark
                  status={cell.status}
                  late={cell.late ?? false}
                  context={formatDayShort(day.date)}
                  future={isBlankFutureCell(cell)}
                />
              ) : null}
              {/* Hours worked that day (R15.3), short so a phone's narrow day still fits. */}
              {cell?.workedMinutes != null ? (
                <Text as="span" variant="micro" color="secondary">
                  <Box as="span" aria-hidden>
                    {formatHoursShort(cell.workedMinutes)}
                  </Box>
                  <VisuallyHidden>worked {formatWorked(cell.workedMinutes)}</VisuallyHidden>
                </Text>
              ) : null}
            </Box>
          );
        }}
      />
      {t ? (
        <Text variant="caption" color="secondary">
          Present {t.present} · Half-days {t.halfDays} · Leave {t.leave} · Absent {t.absent} ·
          Week-off {t.weekOff} · Holiday {t.holiday} · Unmarked {t.unmarked} · Late {t.lateDays}
          {t.lateFromBreakDays ? ` · Late from break ${t.lateFromBreakDays}` : ''} · Worked{' '}
          {formatHoursShort(t.workedMinutes) || '0m'}
        </Text>
      ) : null}
      <AttendanceLegend />
    </Stack>
  );
}
