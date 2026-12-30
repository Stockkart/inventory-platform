import { useEffect, useState } from 'react';
import {
  Alert,
  Badge,
  Box,
  Button,
  Card,
  CardBody,
  EditModal,
  FormField,
  Inline,
  Input,
  PageHeader,
  PaginationBar,
  SegmentedControl,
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
  Textarea,
  hrChrome,
  type BadgeVariant,
} from '@inventory-platform/ui-kit';
import { useNotify } from '@inventory-platform/session';
import {
  ATTENDANCE_REQUEST_REASON_LABELS,
  ATTENDANCE_REQUEST_STATUS_LABELS,
  formatDate,
  requestTimesText,
  validateRequestTimes,
  type AttendanceRequestResponse,
  type AttendanceRequestStatus,
} from '@inventory-platform/hr/types';
import { useHrAccess } from '../access/useHrAccess';
import { useAttendanceRequestsQuery, useDecideAttendanceRequestMutation } from '../queries/hooks';
import { usePageGuide } from '@inventory-platform/routing';
import {
  HR_ATTENDANCE_REQUESTS_GUIDE_ID,
  HR_ATTENDANCE_REQUESTS_GUIDE_STEPS,
  HR_ATTENDANCE_REQUESTS_MARKS,
} from '../lib/pageGuides';

type StatusFilter = AttendanceRequestStatus | 'ALL';

const STATUS_FILTERS: { value: StatusFilter; label: string }[] = [
  { value: 'PENDING', label: 'Waiting' },
  { value: 'APPROVED', label: 'Approved' },
  { value: 'REJECTED', label: 'Rejected' },
  { value: 'ALL', label: 'All' },
];

const STATUS_BADGE: Record<AttendanceRequestStatus, BadgeVariant> = {
  PENDING: 'warning',
  APPROVED: 'success',
  REJECTED: 'danger',
  WITHDRAWN: 'neutral',
};

const NOTE_MAX = 200;

interface Decision {
  request: AttendanceRequestResponse;
  kind: 'approve' | 'reject';
}

/**
 * Workers' attendance requests (team-app-requests-notices R2.3, MARK_ATTENDANCE): a worker who
 * could not check in with the Stockkart Team app asks for a day to be marked. **Approve** writes
 * the times (as asked, or corrected here) and the register shows the day as "Approved request";
 * **Reject** sends a note back. New requests arrive live through the HR signal.
 */
export function AttendanceRequestsPage() {
  const { can } = useHrAccess();
  const canMark = can('MARK_ATTENDANCE');
  const [status, setStatus] = useState<StatusFilter>('PENDING');
  const [page, setPage] = useState(0);
  const [size, setSize] = useState(20);
  const [decision, setDecision] = useState<Decision | null>(null);

  const list = useAttendanceRequestsQuery(
    { status: status === 'ALL' ? null : status, page, size },
    canMark,
  );

  usePageGuide(
    canMark
      ? {
          id: HR_ATTENDANCE_REQUESTS_GUIDE_ID,
          ready: !list.isLoading,
          steps: HR_ATTENDANCE_REQUESTS_GUIDE_STEPS,
        }
      : null,
  );

  if (!canMark) {
    return (
      <Stack gap="md">
        <Alert variant="info">
          You need permission to mark attendance to see attendance requests.
        </Alert>
      </Stack>
    );
  }

  const rows = list.data?.items ?? [];
  const total = list.data?.totalItems ?? 0;
  const pending = list.data?.pending ?? 0;

  return (
    <Stack gap="md">
      <PageHeader description="Staff who could not check in with the Stockkart Team app ask you to mark the day here." />
      <Box className={hrChrome.hrPageToolbar} data-guide={HR_ATTENDANCE_REQUESTS_MARKS.status}>
        <SegmentedControl<StatusFilter>
          aria-label="Show requests"
          options={STATUS_FILTERS.map((f) =>
            f.value === 'PENDING' && pending > 0 ? { ...f, label: `Waiting (${pending})` } : f,
          )}
          value={status}
          onChange={(v) => {
            setStatus(v);
            setPage(0);
          }}
        />
      </Box>

      {list.error ? <Alert variant="danger">{list.error.message}</Alert> : null}

      <Card data-guide={HR_ATTENDANCE_REQUESTS_MARKS.list}>
        <CardBody>
          <Table aria-label="Attendance requests">
            <TableHead>
              <TableRow>
                <TableHeaderCell>Employee</TableHeaderCell>
                <TableHeaderCell>Day</TableHeaderCell>
                <TableHeaderCell>Times asked</TableHeaderCell>
                <TableHeaderCell>Reason</TableHeaderCell>
                <TableHeaderCell>Status</TableHeaderCell>
                <TableHeaderCell>Actions</TableHeaderCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {list.isLoading ? (
                <TableLoadingRow colSpan={6} />
              ) : rows.length === 0 ? (
                <TableEmptyRow
                  colSpan={6}
                  message={status === 'PENDING' ? 'No requests waiting' : 'No requests'}
                />
              ) : (
                rows.map((r, i) => (
                  <TableRow key={r.id}>
                    <TableCell>
                      <Stack gap="xs">
                        <Text as="span">{r.employeeName ?? 'Employee'}</Text>
                        {r.employeeCode ? (
                          <Text as="span" variant="caption" color="muted">
                            {r.employeeCode}
                          </Text>
                        ) : null}
                      </Stack>
                    </TableCell>
                    <TableCell>{formatDate(r.date)}</TableCell>
                    <TableCell>
                      <Stack gap="xs">
                        <Text as="span">
                          {requestTimesText(r.checkIn, r.checkOut, r.nextMorningBefore)}
                        </Text>
                        {r.status === 'APPROVED' &&
                        (r.approvedCheckIn !== r.checkIn || r.approvedCheckOut !== r.checkOut) ? (
                          <Text as="span" variant="caption" color="muted">
                            Marked{' '}
                            {requestTimesText(
                              r.approvedCheckIn,
                              r.approvedCheckOut,
                              r.nextMorningBefore,
                            )}
                          </Text>
                        ) : null}
                      </Stack>
                    </TableCell>
                    <TableCell>
                      <Stack gap="xs">
                        <Text as="span">
                          {ATTENDANCE_REQUEST_REASON_LABELS[r.reason] ?? r.reason}
                        </Text>
                        {r.note ? (
                          <Text as="span" variant="caption" color="muted">
                            {r.note}
                          </Text>
                        ) : null}
                      </Stack>
                    </TableCell>
                    <TableCell>
                      <Stack gap="xs" align="start">
                        <Badge variant={STATUS_BADGE[r.status] ?? 'neutral'}>
                          {ATTENDANCE_REQUEST_STATUS_LABELS[r.status] ?? r.status}
                        </Badge>
                        {r.decisionNote ? (
                          <Text as="span" variant="caption" color="muted">
                            {r.decisionNote}
                          </Text>
                        ) : null}
                      </Stack>
                    </TableCell>
                    <TableCell>
                      {r.status === 'PENDING' ? (
                        <Inline
                          gap="xs"
                          data-guide={i === 0 ? HR_ATTENDANCE_REQUESTS_MARKS.decide : undefined}
                        >
                          <Button
                            type="button"
                            size="sm"
                            variant="solid"
                            aria-label={`Approve ${r.employeeName ?? 'request'} ${r.date}`}
                            onClick={() => setDecision({ request: r, kind: 'approve' })}
                          >
                            Approve
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            aria-label={`Reject ${r.employeeName ?? 'request'} ${r.date}`}
                            onClick={() => setDecision({ request: r, kind: 'reject' })}
                          >
                            Reject
                          </Button>
                        </Inline>
                      ) : null}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardBody>
      </Card>

      <PaginationBar
        page={page}
        totalPages={Math.ceil(total / size)}
        totalItems={total}
        pageSize={size}
        // Backend caps page size at 50.
        pageSizeOptions={[20, 50]}
        onPageChange={setPage}
        onPageSizeChange={(n) => {
          setSize(n);
          setPage(0);
        }}
      />

      <DecideModal decision={decision} onClose={() => setDecision(null)} />
    </Stack>
  );
}

function DecideModal({ decision, onClose }: { decision: Decision | null; onClose: () => void }) {
  const decide = useDecideAttendanceRequestMutation();
  const [checkIn, setCheckIn] = useState('');
  const [checkOut, setCheckOut] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!decision) return;
    setCheckIn(decision.request.checkIn ?? '');
    setCheckOut(decision.request.checkOut ?? '');
    setNote('');
    setError(null);
  }, [decision]);

  if (!decision) return null;
  const { request, kind } = decision;
  const approving = kind === 'approve';

  const save = () => {
    if (approving) {
      // employee-shifts S6.5: with night hours a check-out earlier than the check-in is the next
      // morning, as on the manual mark form
      const problem = validateRequestTimes(checkIn, checkOut, request.nextMorningBefore);
      if (problem) return setError(problem);
    }
    if (note.trim().length > NOTE_MAX) {
      return setError(`The note may have at most ${NOTE_MAX} characters.`);
    }
    setError(null);
    decide.mutate(
      {
        id: request.id,
        decision: kind,
        body: approving
          ? { checkIn: checkIn || null, checkOut: checkOut || null, note: note.trim() || null }
          : { note: note.trim() || null },
      },
      {
        onSuccess: (saved) => {
          useNotify.success(
            approving
              ? `Attendance marked for ${saved.employeeName ?? 'the employee'} on ${formatDate(
                  saved.date,
                )}`
              : 'Request rejected',
          );
          onClose();
        },
        // Plain-English refusals: marked by hand, approved leave, finalised month, already handled.
        onError: (err) => setError(err.message || 'Could not save'),
      },
    );
  };

  return (
    <EditModal
      open
      title={approving ? 'Approve attendance request' : 'Reject attendance request'}
      onClose={onClose}
      onCancel={onClose}
      onSave={save}
      saving={decide.isPending}
      error={error}
      saveLabel={approving ? 'Approve and mark' : 'Reject'}
    >
      <Stack gap="md">
        <Text>
          {request.employeeName ?? 'Employee'} · {formatDate(request.date)} ·{' '}
          {ATTENDANCE_REQUEST_REASON_LABELS[request.reason] ?? request.reason}
        </Text>
        {approving ? (
          <>
            <Text variant="caption" color="muted">
              Correct the times if needed. A day someone already marked by hand is not changed.
            </Text>
            <Inline gap="sm" flexWrap align="start">
              <FormField label="Check-in" id="hr-request-in">
                <Input
                  id="hr-request-in"
                  type="time"
                  value={checkIn}
                  onChange={(e) => setCheckIn(e.target.value)}
                />
              </FormField>
              <FormField label="Check-out" id="hr-request-out">
                <Input
                  id="hr-request-out"
                  type="time"
                  value={checkOut}
                  onChange={(e) => setCheckOut(e.target.value)}
                />
              </FormField>
            </Inline>
            {request.nextMorningBefore ? (
              // employee-shifts S6.5: say how a check-out earlier than the check-in is read
              <Text variant="caption" color="muted">
                Night shift: a time before {request.nextMorningBefore}, or a check-out earlier than
                the check-in, is the next morning.
              </Text>
            ) : null}
          </>
        ) : null}
        <FormField
          label={approving ? 'Note to the employee (optional)' : 'Why (shown to the employee)'}
          id="hr-request-note"
        >
          <Textarea
            id="hr-request-note"
            rows={2}
            maxLength={NOTE_MAX}
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
        </FormField>
      </Stack>
    </EditModal>
  );
}
