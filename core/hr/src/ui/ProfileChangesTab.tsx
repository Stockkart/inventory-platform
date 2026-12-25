import { useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Card,
  CardBody,
  ChoiceList,
  FilterDropdown,
  FilterStrip,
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
  VisuallyHidden,
} from '@inventory-platform/ui-kit';
import { useNotify } from '@inventory-platform/session';
import type {
  ProfileChangeRequestResponse,
  ProfileChangeStatus,
} from '@inventory-platform/hr/types';
import { useDecideProfileChangeMutation, useProfileChangesQuery } from '../queries/hooks';
import { EmployeeNameLink } from './EmployeeNameLink';
import { RequestedTime } from './JoinRequestRow';
import { RejectReasonModal } from './RejectReasonModal';

type ListStatus = Exclude<ProfileChangeStatus, 'WITHDRAWN'>;

const STATUS_OPTIONS: { value: ListStatus; label: string }[] = [
  { value: 'PENDING', label: 'Pending' },
  { value: 'APPROVED', label: 'Approved' },
  { value: 'REJECTED', label: 'Rejected' },
];
const COLUMNS = 5;

const EMPTY: Record<ListStatus, string> = {
  PENDING: 'No one is waiting for a change to their details',
  APPROVED: 'No approved changes yet',
  REJECTED: 'No rejected changes',
};

/** "Profile changes (2)" / "Profile changes" while the count is still loading. */
export function profileChangesTabLabel(pendingCount: number | undefined): string {
  return pendingCount == null ? 'Profile changes' : `Profile changes (${pendingCount})`;
}

interface ChangedValueProps {
  before?: string | null;
  after?: string | null;
}

/** One field: the value alone when unchanged, else "old → new". */
function ChangedValue({ before, after }: ChangedValueProps) {
  const was = before || '—';
  const now = after || '—';
  if (was === now) return <Text as="span">{now}</Text>;
  return (
    <Box as="span">
      <Text as="span" color="muted">
        {was}
      </Text>
      <Text as="span" aria-hidden>
        {' → '}
      </Text>
      <VisuallyHidden> changes to </VisuallyHidden>
      <Text as="span" weight="semibold">
        {now}
      </Text>
    </Box>
  );
}

/**
 * The Profile changes tab of the Employees page (team-app-fixes R10.3): a worker's new name or
 * phone from the Stockkart Team app waits here, before → after. Approve changes the login and the
 * employee together; Reject keeps the old details and tells the worker, with the optional reason.
 * A refusal (the worker sent newer details, or someone else decided) shows the server's words and
 * the list reloads. Shown only to ADD_EDIT_EMPLOYEES, so the permission is not checked again.
 */
export function ProfileChangesTab() {
  const [status, setStatus] = useState<ListStatus>('PENDING');
  const [statusOpen, setStatusOpen] = useState(false);
  const [rejecting, setRejecting] = useState<ProfileChangeRequestResponse | null>(null);
  const list = useProfileChangesQuery(status);
  const decide = useDecideProfileChangeMutation();
  const rows = list.data ?? [];

  const nameOf = (r: ProfileChangeRequestResponse) =>
    r.employeeName || r.before.name || r.employeeCode || 'This employee';

  const approve = (r: ProfileChangeRequestResponse) => {
    decide.mutate(
      { id: r.id, decision: 'approve' },
      {
        onSuccess: () => useNotify.success(`${nameOf(r)}'s details updated`),
        onError: (err) => useNotify.error(err.message || 'Could not approve the change'),
      },
    );
  };

  const reject = (reason: string | null) => {
    if (!rejecting) return;
    const r = rejecting;
    decide.mutate(
      { id: r.id, decision: 'reject', note: reason },
      {
        onSuccess: () => {
          setRejecting(null);
          useNotify.success(`${nameOf(r)}'s change not approved`);
        },
        onError: (err) => {
          setRejecting(null);
          useNotify.error(err.message || 'Could not reject the change');
        },
      },
    );
  };

  return (
    <Stack gap="md">
      <Inline gap="sm" justify="between" align="center" flexWrap>
        <FilterStrip aria-label="Profile change filters">
          <FilterDropdown
            label="Status"
            value={STATUS_OPTIONS.find((o) => o.value === status)?.label}
            open={statusOpen}
            onOpenChange={setStatusOpen}
          >
            <ChoiceList
              aria-label="Status"
              options={STATUS_OPTIONS}
              value={status}
              onChange={(v) => {
                setStatus(v as ListStatus);
                setStatusOpen(false);
              }}
            />
          </FilterDropdown>
        </FilterStrip>
        {status === 'PENDING' && list.data ? (
          <Text variant="caption" color="secondary" aria-live="polite">
            {rows.length} waiting
          </Text>
        ) : null}
      </Inline>

      {list.error ? <Alert variant="danger">{list.error.message}</Alert> : null}

      <Card>
        <CardBody>
          <Table aria-label="Profile changes">
            <TableHead>
              <TableRow>
                <TableHeaderCell>Employee</TableHeaderCell>
                <TableHeaderCell>Name</TableHeaderCell>
                <TableHeaderCell>Phone</TableHeaderCell>
                <TableHeaderCell>Requested</TableHeaderCell>
                <TableHeaderCell>{status === 'PENDING' ? 'Actions' : 'Note'}</TableHeaderCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {list.isLoading ? (
                <TableLoadingRow colSpan={COLUMNS} />
              ) : rows.length === 0 ? (
                <TableEmptyRow colSpan={COLUMNS} message={EMPTY[status]} />
              ) : (
                rows.map((r) => {
                  const who = nameOf(r);
                  return (
                    <TableRow key={r.id}>
                      <TableCell>
                        <EmployeeNameLink
                          employeeId={r.employeeId}
                          name={who}
                          code={r.employeeCode}
                        />
                      </TableCell>
                      <TableCell>
                        <ChangedValue before={r.before.name} after={r.requested.name} />
                      </TableCell>
                      <TableCell>
                        <ChangedValue before={r.before.phone} after={r.requested.phone} />
                      </TableCell>
                      <TableCell>
                        {r.createdAt ? <RequestedTime at={r.createdAt} variant="body" /> : '—'}
                      </TableCell>
                      <TableCell>
                        {r.status === 'PENDING' ? (
                          <Inline gap="xs" flexWrap>
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              aria-label={`Reject change for ${who}`}
                              onClick={() => setRejecting(r)}
                              disabled={decide.isPending}
                            >
                              Reject
                            </Button>
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              aria-label={`Approve change for ${who}`}
                              onClick={() => approve(r)}
                              disabled={decide.isPending}
                            >
                              Approve
                            </Button>
                          </Inline>
                        ) : (
                          r.note || '—'
                        )}
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </CardBody>
      </Card>

      <RejectReasonModal
        open={rejecting != null}
        count={1}
        requesterName={rejecting ? nameOf(rejecting) : null}
        saving={decide.isPending}
        placeholder="e.g. Use your full name"
        onClose={() => setRejecting(null)}
        onConfirm={reject}
      />
    </Stack>
  );
}
