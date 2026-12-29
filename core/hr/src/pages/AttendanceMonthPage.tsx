import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router';
import {
  ATTENDANCE_SOURCE_META,
  Alert,
  Box,
  Button,
  CenteredLoader,
  ConfirmDialog,
  DenseTable,
  DenseTableCell,
  DenseTableHeaderCell,
  DenseTableRow,
  DenseTableSurface,
  EmptyState,
  MonthPicker,
  PageHeader,
  Stack,
  TableBody,
  TableHead,
  Text,
  hrChrome,
} from '@inventory-platform/ui-kit';
import { useNotify } from '@inventory-platform/session';
import {
  DAY_STATUS_LABELS,
  NO_REGISTER_FILTERS,
  currentMonth,
  cycleRange,
  daySourceIcon,
  formatDateRange,
  formatDayShort,
  formatHoursShort,
  formatMonth,
  formatWorked,
  hasRegisterFilters,
  isBlankFutureCell,
  matchesRegisterFilters,
  type MonthRegisterCell,
  type MonthRegisterRow,
  type MonthRegisterTotals,
  type RederiveAttendanceResponse,
  type RegisterFilters,
} from '@inventory-platform/hr/types';
import { useHrAccess } from '../access/useHrAccess';
import { attendanceApi } from '../api/attendance.api';
import { deliverHrFile } from '../api/download';
import {
  useHrDownload,
  useHrSettingsQuery,
  useMonthRegisterQuery,
  useRederiveAttendanceMutation,
} from '../queries/hooks';
import { AttendanceDayDrawer } from '../ui/AttendanceDayDrawer';
import { EmployeeNameLink } from '../ui/EmployeeNameLink';
import { RegisterFilterBar } from '../ui/RegisterFilterBar';
import { AttendanceLegend, AttendanceMark } from '../ui/AttendanceMark';
import { usePageGuide } from '@inventory-platform/routing';
import {
  HR_ATTENDANCE_MONTH_GUIDE_ID,
  HR_ATTENDANCE_MONTH_GUIDE_STEPS,
  HR_ATTENDANCE_MONTH_MARKS,
} from '../lib/pageGuides';

const WEEKDAY_LETTER = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

/** Totals columns, in the order the owner reads a register (R5.12). */
const TOTAL_COLUMNS: Array<{
  key: Exclude<keyof MonthRegisterTotals, 'lateFromBreakDays'>;
  label: string;
}> = [
  { key: 'present', label: 'Present' },
  { key: 'halfDays', label: 'Half' },
  { key: 'leave', label: 'Leave' },
  { key: 'absent', label: 'Absent' },
  { key: 'weekOff', label: 'Week-off' },
  { key: 'holiday', label: 'Holiday' },
  { key: 'unmarked', label: 'Unmarked' },
];

/** 3 → "3", 2.5 → "2.5" (half days come from half-day leave). */
function formatCount(n: number): string {
  return Number.isInteger(n) ? String(n) : n.toFixed(1);
}

function weekdayOf(date: string): number {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

/**
 * "Asha, Thu, 1 Oct: Present, late, worked 8 h 15 min, by Attendance app" (R8.1: the source is
 * spoken too; R15.3: so are the hours).
 */
function spoken(name: string, date: string, cell: MonthRegisterCell): string {
  const source = daySourceIcon(cell);
  return `${name}, ${formatDayShort(date)}: ${DAY_STATUS_LABELS[cell.status]}${
    cell.late ? ', late' : ''
  }${cell.lateFromBreak ? ', late from break' : ''}${cell.awayFromShop ? ', away from shop' : ''}${
    cell.workedMinutes != null ? `, worked ${formatWorked(cell.workedMinutes)}` : ''
  }${source ? `, ${ATTENDANCE_SOURCE_META[source].word}` : ''}`;
}

/** Result toast of "Recalculate days": what changed and that hand marks were kept. */
export function rederiveMessage(r: RederiveAttendanceResponse): string {
  const days = (n: number) => `${n} day${n === 1 ? '' : 's'}`;
  const leftAsIs = (n: number) => (n === 1 ? 'was left as it is' : 'were left as they are');
  return [
    r.updated === 0
      ? 'Every day from app punches was already up to date.'
      : `Recalculated ${days(r.updated)} from app punches.`,
    r.handMarked > 0 ? `${days(r.handMarked)} marked by hand ${leftAsIs(r.handMarked)}.` : null,
    r.skipped > 0 ? `${days(r.skipped)} changed meanwhile and ${leftAsIs(r.skipped)}.` : null,
  ]
    .filter(Boolean)
    .join(' ');
}

/**
 * The "Source" filter on the month register (R8.10): an employee stays listed when at least one
 * of their days in the month carries a chosen source. Future days have nothing yet.
 */
function rowMatches(row: MonthRegisterRow, filters: RegisterFilters): boolean {
  if (!hasRegisterFilters(filters)) return true;
  return row.cells.some((cell) => !cell.future && matchesRegisterFilters(cell, filters));
}

/**
 * Month register (R5.11, R5.12): employees × days with totals per employee. A cell opens the day
 * in a side drawer; its change history is shown to MARK_ATTENDANCE users only (R5.15).
 * "Recalculate days" (MARK_ATTENDANCE, open months only) works the month's app-punch days out
 * again by today's rules (R16.2).
 */
export function AttendanceMonthPage() {
  const navigate = useNavigate();
  const { can } = useHrAccess();
  const canView = can('VIEW_ATTENDANCE');
  const canMark = can('MARK_ATTENDANCE');
  const thisMonth = currentMonth();
  const [period, setPeriod] = useState(thisMonth);
  const [open, setOpen] = useState<{
    employeeId: string;
    name: string;
    date: string;
    cell: MonthRegisterCell;
  } | null>(null);

  /** "Source" only (R8.10): chips, and so "Flagged", exist on the daily register alone. */
  const [filters, setFilters] = useState<RegisterFilters>(NO_REGISTER_FILTERS);

  const month = useMonthRegisterQuery(period, undefined, canView);
  const download = useHrDownload();
  const [confirmRederive, setConfirmRederive] = useState(false);
  const rederive = useRederiveAttendanceMutation();
  // The salary month's dates for the confirm; read only when it opens.
  const settings = useHrSettingsQuery(confirmRederive);
  const salaryMonth = settings.data ? cycleRange(period, settings.data.payCycleStartDay) : null;
  const allRows = month.data?.rows;
  const rows = useMemo(
    () => (allRows ?? []).filter((row) => rowMatches(row, filters)),
    [allRows, filters],
  );

  // Not while a day is open in the drawer.
  usePageGuide(
    canView
      ? {
          id: HR_ATTENDANCE_MONTH_GUIDE_ID,
          ready: !month.isLoading,
          steps: HR_ATTENDANCE_MONTH_GUIDE_STEPS,
          canAutoStart: () => open === null,
        }
      : null,
  );

  if (!canView) {
    return (
      <Stack gap="md">
        <Alert variant="info">You do not have permission to see attendance in this shop.</Alert>
      </Stack>
    );
  }

  const data = month.data;
  const total = allRows?.length ?? 0;
  const dates = data?.dates ?? [];

  return (
    <Stack gap="md">
      <PageHeader description="Everyone's attendance for the month, with totals." />

      <Box className={hrChrome.hrPageToolbar}>
        <Box data-guide={HR_ATTENDANCE_MONTH_MARKS.month}>
          <MonthPicker value={period} onChange={setPeriod} max={thisMonth} label="Month" />
        </Box>
        <Box className={hrChrome.hrPageToolbarEnd}>
          <Button
            type="button"
            variant="outline"
            onClick={() => navigate('/dashboard/hr/attendance')}
            data-guide={HR_ATTENDANCE_MONTH_MARKS.daily}
          >
            Daily register
          </Button>
          {/* R5.12 / R12.1: the register as Excel (VIEW_ATTENDANCE, same as this page). */}
          <Button
            type="button"
            variant="outline"
            loading={download.pending != null}
            data-guide={HR_ATTENDANCE_MONTH_MARKS.download}
            onClick={() =>
              void download.run('month-export', async () =>
                deliverHrFile(await attendanceApi.monthExport(period), 'xlsx'),
              )
            }
          >
            Download Excel
          </Button>
          {/* Finalised (or closed for this user) months cannot be recalculated (R16.2). */}
          {canMark && data && !data.locked ? (
            <Button
              type="button"
              variant="outline"
              loading={rederive.isPending}
              onClick={() => setConfirmRederive(true)}
            >
              Recalculate days
            </Button>
          ) : null}
        </Box>
      </Box>

      {total > 0 ? (
        <Box data-guide={HR_ATTENDANCE_MONTH_MARKS.filters}>
          <RegisterFilterBar
            filters={filters}
            onChange={setFilters}
            shown={{ matched: rows.length, total }}
          />
        </Box>
      ) : null}

      {data?.locked ? (
        <Alert variant="warning">
          Payroll for {formatMonth(period)} is finalised, so this month cannot be changed. Reopen
          payroll to change it.
        </Alert>
      ) : null}
      {month.error ? <Alert variant="danger">{month.error.message}</Alert> : null}

      {month.isLoading ? (
        <CenteredLoader label="Loading register…" />
      ) : total > 0 && rows.length === 0 ? (
        <Text color="muted">No employee matches these filters in {formatMonth(period)}.</Text>
      ) : rows.length === 0 && !month.error ? (
        <EmptyState
          title={`Nobody was employed in ${formatMonth(period)}`}
          action={
            <Button
              type="button"
              variant="solid"
              onClick={() => navigate('/dashboard/hr/employees')}
            >
              Go to employees
            </Button>
          }
        />
      ) : rows.length > 0 ? (
        <Stack gap="sm" data-guide={HR_ATTENDANCE_MONTH_MARKS.register}>
          <DenseTable className={hrChrome.hrRegisterScroll}>
            <DenseTableSurface aria-label={`Attendance register, ${formatMonth(period)}`}>
              <TableHead>
                <DenseTableRow>
                  <DenseTableHeaderCell scope="col" className={hrChrome.hrRegisterNameCell}>
                    Employee
                  </DenseTableHeaderCell>
                  {dates.map((d) => (
                    <DenseTableHeaderCell
                      key={d}
                      scope="col"
                      abbr={formatDayShort(d)}
                      className={hrChrome.hrRegisterDayCell}
                    >
                      <Box as="span" className={hrChrome.hrRegisterDayHead}>
                        <Text as="span" variant="caption">
                          {Number(d.slice(8, 10))}
                        </Text>
                        <Text as="span" variant="micro" color="muted">
                          {WEEKDAY_LETTER[weekdayOf(d)]}
                        </Text>
                      </Box>
                    </DenseTableHeaderCell>
                  ))}
                  {TOTAL_COLUMNS.map((c) => (
                    <DenseTableHeaderCell
                      key={c.key}
                      scope="col"
                      className={hrChrome.hrRegisterTotalCell}
                      data-guide={
                        c.key === 'present' ? HR_ATTENDANCE_MONTH_MARKS.totals : undefined
                      }
                    >
                      {c.label}
                    </DenseTableHeaderCell>
                  ))}
                  <DenseTableHeaderCell scope="col" className={hrChrome.hrRegisterTotalCell}>
                    Hours
                  </DenseTableHeaderCell>
                </DenseTableRow>
              </TableHead>
              <TableBody>
                {rows.map((row) => (
                  <DenseTableRow key={row.employeeId}>
                    <DenseTableHeaderCell scope="row" className={hrChrome.hrRegisterNameCell}>
                      <EmployeeNameLink
                        employeeId={row.employeeId}
                        name={row.name}
                        code={row.code}
                      />
                    </DenseTableHeaderCell>
                    {row.cells.map((cell, i) => {
                      const date = dates[i];
                      // Future days and days outside employment have nothing to open. "Future"
                      // is the server's flag (run B6); a future holiday or leave still opens.
                      const future = isBlankFutureCell(cell);
                      return (
                        <DenseTableCell key={date} className={hrChrome.hrRegisterDayCell}>
                          {future || cell.status === 'NOT_EMPLOYED' ? (
                            <AttendanceMark
                              status={cell.status}
                              future={future}
                              context={`${row.name}, ${formatDayShort(date)}`}
                            />
                          ) : (
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              className={hrChrome.hrRegisterDayButton}
                              aria-label={`${spoken(row.name, date, cell)}. Show day detail`}
                              onClick={() =>
                                setOpen({ employeeId: row.employeeId, name: row.name, date, cell })
                              }
                            >
                              <AttendanceMark
                                status={cell.status}
                                late={Boolean(cell.late || cell.lateFromBreak || cell.awayFromShop)}
                                source={daySourceIcon(cell)}
                              />
                            </Button>
                          )}
                        </DenseTableCell>
                      );
                    })}
                    {TOTAL_COLUMNS.map((c) => (
                      <DenseTableCell
                        key={c.key}
                        className={hrChrome.hrRegisterTotalCell}
                        data-total={c.key}
                      >
                        {formatCount(row.totals[c.key])}
                      </DenseTableCell>
                    ))}
                    <DenseTableCell className={hrChrome.hrRegisterTotalCell} data-total="hours">
                      {formatHoursShort(row.totals.workedMinutes) || '0m'}
                    </DenseTableCell>
                  </DenseTableRow>
                ))}
              </TableBody>
            </DenseTableSurface>
          </DenseTable>
          <Box data-guide={HR_ATTENDANCE_MONTH_MARKS.legend}>
            <AttendanceLegend />
          </Box>
        </Stack>
      ) : null}

      <AttendanceDayDrawer day={open} canSeeHistory={canMark} onClose={() => setOpen(null)} />

      <ConfirmDialog
        open={confirmRederive}
        title="Recalculate days?"
        message={
          <Stack gap="sm">
            <Text>
              The hours of every day in {formatMonth(period)}
              {salaryMonth ? ` (${formatDateRange(salaryMonth.from, salaryMonth.to)})` : ''} that
              came from app punches are worked out again: every check-in and check-out counts, and
              the break is taken off when the person did not check out for it.
            </Text>
            <Text>Days marked by hand are never changed.</Text>
          </Stack>
        }
        confirmLabel="Recalculate"
        loading={rederive.isPending}
        onCancel={() => setConfirmRederive(false)}
        onConfirm={() =>
          rederive.mutate(period, {
            onSuccess: (r) => {
              useNotify.success(rederiveMessage(r));
              setConfirmRederive(false);
            },
            // 409: payroll finalised, or closed for the review ("…cannot be changed").
            onError: (err) => {
              useNotify.error(err.message || 'Could not recalculate the days');
              setConfirmRederive(false);
            },
          })
        }
      />
    </Stack>
  );
}
