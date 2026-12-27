import { useState } from 'react';
import {
  Alert,
  Badge,
  Box,
  Button,
  Card,
  CardBody,
  CenteredLoader,
  ConfirmDialog,
  Inline,
  MonthPicker,
  PageHeader,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableEmptyRow,
  TableHead,
  TableHeaderCell,
  TableLoadingRow,
  TableRow,
  Text,
  hrChrome,
  useSharePdf,
} from '@inventory-platform/ui-kit';
import { useNotify } from '@inventory-platform/session';
import {
  currentMonth,
  formatDate,
  formatDayRange,
  formatInr,
  formatMonth,
  formatSalaryPeriod,
  formatPay,
  todayIso,
  type LeaveRequestResponse,
  type MyPayslipResponse,
} from '@inventory-platform/hr/types';
import { useHrAccess } from '../access/useHrAccess';
import { deliverHrFile, openOrDownloadPdf } from '../api/download';
import { meApi } from '../api/me.api';
import {
  useCancelMyLeaveMutation,
  useHrDownload,
  useMyAttendanceQuery,
  useMyLeaveQuery,
  useMyPayslipsQuery,
  useMyProfileQuery,
  useWithdrawMyLeaveCancelMutation,
} from '../queries/hooks';
import { AskLeaveModal } from '../ui/AskLeaveModal';
import { AttendanceCalendar } from '../ui/AttendanceCalendar';
import { paymentText } from '../ui/EmployeeProfileTab';
import { LeaveBalancesTable } from '../ui/LeaveBalancesTable';
import { LeaveRequestsTable } from '../ui/LeaveRequestsTable';
import { MyPairingCard } from '../ui/MyPairingCard';
import { usePageGuide } from '@inventory-platform/routing';
import { HR_ME_GUIDE_ID, HR_ME_GUIDE_STEPS, HR_ME_MARKS } from '../lib/pageGuides';

/** Months a request touches (YYYY-MM), first and last. */
function monthsOf(r: LeaveRequestResponse): string[] {
  return [r.fromDate.slice(0, 7), r.toDate.slice(0, 7)];
}

function AttendanceSection() {
  const thisMonth = currentMonth();
  const [period, setPeriod] = useState(thisMonth);
  const month = useMyAttendanceQuery(period);
  // `/me/attendance` is a one-row register: the caller only.
  const row = month.data?.rows[0];

  return (
    <Stack gap="md" as="section" aria-labelledby="hr-me-attendance">
      <Text variant="heading4" as="h3" id="hr-me-attendance">
        My attendance
      </Text>
      <Box className={hrChrome.hrPageToolbar}>
        <MonthPicker value={period} onChange={setPeriod} max={thisMonth} label="Month" />
      </Box>
      {month.error ? <Alert variant="danger">{month.error.message}</Alert> : null}
      {month.isLoading ? (
        <CenteredLoader label="Loading attendance…" />
      ) : row ? (
        <AttendanceCalendar
          period={period}
          row={row}
          dates={month.data?.dates ?? []}
          caption={`My attendance, ${formatMonth(period)}`}
        />
      ) : !month.error ? (
        <Text color="muted">You were not employed in {formatMonth(period)}.</Text>
      ) : null}
    </Stack>
  );
}

function LeaveSection({ lockedMonths }: { lockedMonths: ReadonlySet<string> }) {
  const leave = useMyLeaveQuery(null);
  const cancel = useCancelMyLeaveMutation();
  const withdraw = useWithdrawMyLeaveCancelMutation();
  const [askOpen, setAskOpen] = useState(false);
  const [cancelTarget, setCancelTarget] = useState<LeaveRequestResponse | null>(null);
  const balances = leave.data?.balances ?? null;
  // Approved leave is not cancelled at once: an approver decides (team-app-fixes R8.2).
  const asksApprover = cancelTarget?.status === 'APPROVED';

  const doCancel = () => {
    if (!cancelTarget) return;
    cancel.mutate(cancelTarget.id, {
      onSuccess: (saved) => {
        useNotify.success(
          saved.status === 'CANCEL_REQUESTED'
            ? 'Cancellation requested. Your manager will decide.'
            : 'Leave cancelled',
        );
        setCancelTarget(null);
      },
      // e.g. "already decided" or "payroll for that month is finalised", as the server says.
      onError: (err) => {
        setCancelTarget(null);
        useNotify.error(err.message || 'Could not cancel the leave');
      },
    });
  };

  const keepLeave = (r: LeaveRequestResponse) => {
    withdraw.mutate(r.id, {
      onSuccess: () => useNotify.success('Your leave stays approved'),
      onError: (err) => useNotify.error(err.message || 'Could not keep the leave'),
    });
  };

  return (
    <Stack gap="md" as="section" aria-labelledby="hr-me-leave">
      <Inline gap="sm" justify="between" flexWrap>
        <Text variant="heading4" as="h3" id="hr-me-leave">
          My leave{balances ? ` (${balances.leaveYear})` : ''}
        </Text>
        <Button
          type="button"
          variant="solid"
          onClick={() => setAskOpen(true)}
          disabled={!balances || balances.balances.length === 0}
        >
          Ask for leave
        </Button>
      </Inline>
      {leave.error ? <Alert variant="danger">{leave.error.message}</Alert> : null}
      {!leave.isLoading && !leave.error && !balances ? (
        <Text color="muted">You are not employed in this leave year, so there is no balance.</Text>
      ) : null}
      <LeaveBalancesTable
        rows={balances ? [balances] : []}
        loading={leave.isLoading}
        hideEmployee
      />
      <Text variant="heading4" as="h4">
        My requests
      </Text>
      <LeaveRequestsTable
        requests={leave.data?.requests ?? []}
        loading={leave.isLoading}
        canDecide={false}
        canCancel
        selfService
        // Own PENDING/APPROVED requests, only while their months' payroll is not finalised.
        isCancellable={(r) => !monthsOf(r).some((m) => lockedMonths.has(m))}
        actionSubject={(r) => `on ${formatDayRange(r.fromDate, r.toDate)}`}
        onAction={(r, action) => (action === 'withdraw' ? keepLeave(r) : setCancelTarget(r))}
        hideEmployee
      />

      <AskLeaveModal
        open={askOpen}
        onClose={() => setAskOpen(false)}
        balances={balances?.balances ?? []}
        defaultDate={todayIso()}
      />
      <ConfirmDialog
        open={cancelTarget != null}
        title={asksApprover ? 'Ask to cancel this leave?' : 'Cancel this leave?'}
        message={
          cancelTarget ? (
            <Text>
              {cancelTarget.leaveTypeName ?? 'Leave'} on{' '}
              {formatDayRange(cancelTarget.fromDate, cancelTarget.toDate)}.
              {asksApprover
                ? ' Your manager has to approve. Until then the leave stays approved.'
                : ' The request is withdrawn.'}
            </Text>
          ) : (
            ''
          )
        }
        confirmLabel={asksApprover ? 'Ask to cancel' : 'Cancel leave'}
        cancelLabel="Keep it"
        loading={cancel.isPending}
        onConfirm={doCancel}
        onCancel={() => setCancelTarget(null)}
      />
    </Stack>
  );
}

function PayslipsSection({
  payslips,
  loading,
  error,
}: {
  payslips: readonly MyPayslipResponse[];
  loading: boolean;
  error: Error | null;
}) {
  const download = useHrDownload();
  const { sharePdf, pendingShare } = useSharePdf(openOrDownloadPdf);
  const sorted = [...payslips].sort((a, b) => (a.period < b.period ? 1 : -1));

  return (
    <Stack gap="md" as="section" aria-labelledby="hr-me-payslips">
      <Text variant="heading4" as="h3" id="hr-me-payslips">
        My payslips
      </Text>
      {error ? <Alert variant="danger">{error.message}</Alert> : null}
      {pendingShare}
      <Table aria-label="My payslips" cards="entry">
        <TableHead>
          <TableRow>
            <TableHeaderCell>Month</TableHeaderCell>
            <TableHeaderCell>Net pay</TableHeaderCell>
            <TableHeaderCell>Payment</TableHeaderCell>
            <TableHeaderCell>Payslip</TableHeaderCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {loading ? (
            <TableLoadingRow colSpan={4} />
          ) : sorted.length === 0 ? (
            <TableEmptyRow
              colSpan={4}
              message="No payslips yet. They appear once a month's payroll is finalised."
            />
          ) : (
            sorted.map((p) => (
              <TableRow key={p.lineId}>
                <TableCell label="Month">{formatSalaryPeriod(p)}</TableCell>
                <TableCell label="Net pay">{formatInr(p.net)}</TableCell>
                <TableCell label="Payment">
                  {p.paymentStatus === 'PAID' ? (
                    <Badge variant="success">
                      Paid{p.paidAt ? ` on ${formatDate(p.paidAt)}` : ''}
                    </Badge>
                  ) : (
                    <Badge variant="neutral">Not paid yet</Badge>
                  )}
                </TableCell>
                <TableCell label="Payslip">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    loading={download.pending === p.lineId}
                    aria-label={`Download payslip for ${formatMonth(p.period)}`}
                    onClick={() =>
                      void download.run(p.lineId, async () =>
                        deliverHrFile(await meApi.payslipPdf(p.lineId), 'pdf', sharePdf),
                      )
                    }
                  >
                    Download
                  </Button>
                </TableCell>
              </TableRow>
            ))
          )}
        </TableBody>
      </Table>
    </Stack>
  );
}

/**
 * My HR (R1.5, R1.6, R6.5, R6.8, R10.5): the signed-in employee's own attendance, leave
 * (balances, requests, ask and cancel) and payslips. Everything comes from `/hr/me/**`, which the
 * server answers for the caller's own employee only; no other employee is ever loaded here.
 */
export function MyHrPage() {
  const { employeeId, accessLoaded } = useHrAccess();
  const linked = employeeId != null;
  const profile = useMyProfileQuery(linked);
  const payslips = useMyPayslipsQuery(linked);
  // A month with a payslip has finalised payroll, so its attendance and leave are locked.
  const lockedMonths = new Set((payslips.data ?? []).map((p) => p.period));

  usePageGuide(
    linked
      ? {
          id: HR_ME_GUIDE_ID,
          ready: accessLoaded && !profile.isLoading && !payslips.isLoading,
          steps: HR_ME_GUIDE_STEPS,
        }
      : null,
  );

  if (!accessLoaded) return <CenteredLoader label="Loading…" />;
  if (!linked) {
    return (
      <Stack gap="md">
        <Alert variant="info">
          My HR is for staff whose login is linked to an employee. Ask the shop owner to link your
          login on the Employees page.
        </Alert>
      </Stack>
    );
  }

  const me = profile.data;
  return (
    <Stack gap="lg">
      <PageHeader description="Your own attendance, leave and payslips." />
      {/* Own Attendance app pairing (R2.13); the card renders only for a linked employee. */}
      <Box data-guide={HR_ME_MARKS.pairing}>
        <MyPairingCard />
      </Box>
      {profile.error ? <Alert variant="danger">{profile.error.message}</Alert> : null}
      {me ? (
        <Card data-guide={HR_ME_MARKS.profile}>
          <CardBody>
            <Stack gap="xs">
              <Text variant="heading4" as="h2">
                {me.name}
              </Text>
              <Text color="secondary">{[me.code, me.designation].filter(Boolean).join(' · ')}</Text>
              {me.salaryAmount != null ? (
                <Text>Pay: {formatPay(me.payType, me.salaryAmount)}</Text>
              ) : null}
              {me.paymentMethod ? <Text>Paid by {paymentText(me)}</Text> : null}
            </Stack>
          </CardBody>
        </Card>
      ) : null}
      <Card data-guide={HR_ME_MARKS.attendance}>
        <CardBody>
          <AttendanceSection />
        </CardBody>
      </Card>
      <Card data-guide={HR_ME_MARKS.leave}>
        <CardBody>
          <LeaveSection lockedMonths={lockedMonths} />
        </CardBody>
      </Card>
      <Card data-guide={HR_ME_MARKS.payslips}>
        <CardBody>
          <PayslipsSection
            payslips={payslips.data ?? []}
            loading={payslips.isLoading}
            error={payslips.error}
          />
        </CardBody>
      </Card>
    </Stack>
  );
}
