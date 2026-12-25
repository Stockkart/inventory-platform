import {
  Badge,
  Button,
  Inline,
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
  type BadgeVariant,
} from '@inventory-platform/ui-kit';
import {
  LEAVE_STATUS_LABELS,
  formatDayRange,
  formatDays,
  type LeaveRequestResponse,
  type LeaveRequestStatus,
  type LeaveRowAction,
} from '@inventory-platform/hr/types';
import { EmployeeNameLink } from './EmployeeNameLink';

const STATUS_VARIANT: Record<LeaveRequestStatus, BadgeVariant> = {
  PENDING: 'warning',
  APPROVED: 'success',
  REJECTED: 'danger',
  CANCELLED: 'neutral',
  CANCEL_REQUESTED: 'warning',
};

export interface LeaveRequestsTableProps {
  requests: readonly LeaveRequestResponse[];
  loading?: boolean;
  /** APPROVE_LEAVE: approve/reject pending requests and decide requests to cancel. */
  canDecide: boolean;
  /** APPROVE_LEAVE or MARK_ATTENDANCE: cancel pending or approved requests. */
  canCancel: boolean;
  onAction: (request: LeaveRequestResponse, action: LeaveRowAction) => void;
  /**
   * The employee's own list (My HR): Cancel on approved leave asks an approver, and a request to
   * cancel can be taken back ("Keep my leave").
   */
  selfService?: boolean;
  /** Hide the employee column (employee detail page). */
  hideEmployee?: boolean;
  /**
   * Extra rule for showing Cancel on a request (My HR: own requests in months that are not
   * locked). Default: every PENDING or APPROVED request.
   */
  isCancellable?: (request: LeaveRequestResponse) => boolean;
  /** Who the action buttons name; default the employee ("Cancel leave for Asha"). */
  actionSubject?: (request: LeaveRequestResponse) => string;
}

/** Leave requests with status and the actions the user may take on each (R6.7, R6.8). */
export function LeaveRequestsTable({
  requests,
  loading,
  canDecide,
  canCancel,
  onAction,
  hideEmployee = false,
  isCancellable,
  actionSubject,
  selfService = false,
}: LeaveRequestsTableProps) {
  const showActions = canDecide || canCancel;
  const cols = 5 + (hideEmployee ? 0 : 1) + (showActions ? 1 : 0);
  return (
    <Table aria-label="Leave requests">
      <TableHead>
        <TableRow>
          {hideEmployee ? null : <TableHeaderCell>Employee</TableHeaderCell>}
          <TableHeaderCell>Leave type</TableHeaderCell>
          <TableHeaderCell>Dates</TableHeaderCell>
          <TableHeaderCell>Days</TableHeaderCell>
          <TableHeaderCell>Status</TableHeaderCell>
          <TableHeaderCell>Reason</TableHeaderCell>
          {showActions ? <TableHeaderCell>Actions</TableHeaderCell> : null}
        </TableRow>
      </TableHead>
      <TableBody>
        {loading ? (
          <TableLoadingRow colSpan={cols} />
        ) : requests.length === 0 ? (
          <TableEmptyRow colSpan={cols} message="No leave requests" />
        ) : (
          requests.map((r) => {
            const who = r.employeeName ?? r.employeeCode ?? 'Employee';
            const pending = r.status === 'PENDING';
            const cancelAsked = r.status === 'CANCEL_REQUESTED';
            // Staff without APPROVE_LEAVE can still cancel leave the employee asked to cancel.
            const cancellable =
              (r.status === 'PENDING' ||
                r.status === 'APPROVED' ||
                (cancelAsked && !selfService && !canDecide)) &&
              (isCancellable ? isCancellable(r) : true);
            const subject = actionSubject ? actionSubject(r) : `for ${who}`;
            return (
              <TableRow key={r.id}>
                {hideEmployee ? null : (
                  <TableCell>
                    <EmployeeNameLink employeeId={r.employeeId} name={who} code={r.employeeCode} />
                  </TableCell>
                )}
                <TableCell>{r.leaveTypeName ?? 'Leave'}</TableCell>
                <TableCell>
                  {formatDayRange(r.fromDate, r.toDate)}
                  {r.halfDay ? ' (half day)' : ''}
                </TableCell>
                <TableCell>{formatDays(r.days)}</TableCell>
                <TableCell>
                  <Badge variant={STATUS_VARIANT[r.status]}>{LEAVE_STATUS_LABELS[r.status]}</Badge>
                  {r.origin === 'RECORDED' ? (
                    <Text as="span" variant="caption" color="muted">
                      {' '}
                      Recorded
                    </Text>
                  ) : null}
                </TableCell>
                <TableCell>
                  <Stack gap="xs">
                    <Text as="span">{r.reason || '—'}</Text>
                    {r.decisionNote ? (
                      <Text variant="caption" color="muted">
                        Note: {r.decisionNote}
                      </Text>
                    ) : null}
                    {r.cancelReason ? (
                      <Text variant="caption" color="muted">
                        Why cancel: {r.cancelReason}
                      </Text>
                    ) : null}
                    {r.cancelDecisionNote ? (
                      <Text variant="caption" color="muted">
                        Cancellation note: {r.cancelDecisionNote}
                      </Text>
                    ) : null}
                  </Stack>
                </TableCell>
                {showActions ? (
                  <TableCell>
                    <Inline gap="xs" flexWrap>
                      {canDecide && pending ? (
                        <>
                          <Button
                            type="button"
                            size="sm"
                            variant="solid"
                            aria-label={`Approve leave for ${who}`}
                            onClick={() => onAction(r, 'approve')}
                          >
                            Approve
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            aria-label={`Reject leave for ${who}`}
                            onClick={() => onAction(r, 'reject')}
                          >
                            Reject
                          </Button>
                        </>
                      ) : null}
                      {canDecide && cancelAsked && !selfService ? (
                        <>
                          <Button
                            type="button"
                            size="sm"
                            variant="solid"
                            aria-label={`Approve cancellation of leave ${subject}`}
                            onClick={() => onAction(r, 'approve-cancel')}
                          >
                            Approve cancellation
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            aria-label={`Keep leave ${subject}`}
                            onClick={() => onAction(r, 'keep')}
                          >
                            Keep leave
                          </Button>
                        </>
                      ) : null}
                      {selfService && cancelAsked ? (
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          aria-label={`Keep my leave ${subject}`}
                          onClick={() => onAction(r, 'withdraw')}
                        >
                          Keep my leave
                        </Button>
                      ) : null}
                      {canCancel && cancellable ? (
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          aria-label={`Cancel leave ${subject}`}
                          onClick={() => onAction(r, 'cancel')}
                        >
                          Cancel
                        </Button>
                      ) : null}
                    </Inline>
                  </TableCell>
                ) : null}
              </TableRow>
            );
          })
        )}
      </TableBody>
    </Table>
  );
}
