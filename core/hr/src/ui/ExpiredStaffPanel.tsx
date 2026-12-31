import { useEffect, useState } from 'react';
import { isApiError } from '@inventory-platform/api-client';
import {
  Alert,
  Box,
  Button,
  Card,
  CardBody,
  PaginationBar,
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
  surfaceChrome,
} from '@inventory-platform/ui-kit';
import { useAuthStore, useNotify } from '@inventory-platform/session';
import { formatDate, todayIst, type EmployeeResponse } from '@inventory-platform/hr/types';
import { useEmployeesQuery, useExpiredShopExitMutation } from '../queries/hooks';
import { ExitEmployeeModal } from './ExitEmployeeModal';

const PAGE_SIZE = 20;
const COLUMNS = 5;
const ASK_OWNER = 'Ask the owner to do this.';
const NO_WAY_BACK =
  'This cannot be undone. If they come back, you add them again as a new employee.';

function isForbidden(error: unknown): boolean {
  return isApiError(error) && error.status === 403;
}

export interface ExpiredStaffPanelProps {
  /** Staff the plan counts, from the API; nothing shows while it is not known. */
  staffCount?: number | null;
  /** Someone was marked as left, so the count has changed. */
  onStaffLeft: () => void;
}

/**
 * Marks staff as left on My Plan of an HR shop whose plan or trial has ended. The API answers only
 * the employee list and the exit then, and any other HR call counts as "plan expired": ask nothing
 * else here, not even the login's permissions (the API's 403 decides).
 */
export function ExpiredStaffPanel({ staffCount, onStaffLeft }: ExpiredStaffPanelProps) {
  const ownUserId = useAuthStore((s) => s.user?.userId);
  const [page, setPage] = useState(0);
  const [leaving, setLeaving] = useState<EmployeeResponse | null>(null);
  const list = useEmployeesQuery({ status: 'ACTIVE', page, size: PAGE_SIZE });
  const exit = useExpiredShopExitMutation();

  const rows = list.data?.items ?? [];
  const totalPages = list.data?.page.totalPages ?? 0;
  // The last person on the last page has left.
  useEffect(() => {
    if (!list.isPlaceholderData && page > 0 && page >= totalPages && list.data) {
      setPage(Math.max(0, totalPages - 1));
    }
  }, [list.isPlaceholderData, list.data, page, totalPages]);

  const handleExit = (employee: EmployeeResponse, exitDate: string) =>
    exit.mutate(
      { id: employee.id, body: { exitDate } },
      {
        onSuccess: () => {
          useNotify.success(`${employee.name} marked as left`);
          setLeaving(null);
          onStaffLeft();
        },
      },
    );

  const forbidden = isForbidden(list.error);

  return (
    <Stack gap="sm">
      <Box className={surfaceChrome.planSectionHeader}>
        <Text as="h3" className={surfaceChrome.planSectionTitle}>
          Mark staff as left
        </Text>
        <Text variant="caption" color="secondary">
          Mark people who no longer work here as left, so you can renew for fewer staff.
        </Text>
      </Box>

      {staffCount != null ? (
        <Stack gap="xs">
          <Text aria-live="polite">Staff counted for your plan: {staffCount}</Text>
          <Text variant="caption" color="secondary">
            People with a future leaving date are still counted until that date.
          </Text>
        </Stack>
      ) : null}

      {forbidden ? <Text>{ASK_OWNER}</Text> : null}

      {list.error && !forbidden ? (
        <Alert variant="danger">
          <Stack gap="sm" align="start">
            <Text>{list.error.message || 'Could not load your staff'}</Text>
            <Button
              type="button"
              variant="outline"
              size="sm"
              loading={list.isFetching}
              onClick={() => void list.refetch()}
            >
              Try again
            </Button>
          </Stack>
        </Alert>
      ) : null}

      {list.data || !list.error ? (
        <Card>
          <CardBody>
            <Table cards aria-label="Staff">
              <TableHead>
                <TableRow>
                  <TableHeaderCell>Name</TableHeaderCell>
                  <TableHeaderCell>Code</TableHeaderCell>
                  <TableHeaderCell>Designation</TableHeaderCell>
                  <TableHeaderCell>Joined</TableHeaderCell>
                  <TableHeaderCell>Actions</TableHeaderCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {list.isLoading ? (
                  <TableLoadingRow colSpan={COLUMNS} />
                ) : rows.length === 0 ? (
                  <TableEmptyRow colSpan={COLUMNS} message="No staff to mark as left" />
                ) : (
                  rows.map((e) => (
                    <TableRow key={e.id}>
                      <TableCell label="Name">{e.name}</TableCell>
                      <TableCell label="Code">{e.code}</TableCell>
                      <TableCell label="Designation">{e.designation || '—'}</TableCell>
                      <TableCell label="Joined">{formatDate(e.joinDate)}</TableCell>
                      <TableCell>
                        {/* The owner's own record is not counted, and leaving cannot be undone. */}
                        {e.userId && e.userId === ownUserId ? (
                          <Text color="secondary">You</Text>
                        ) : (
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            aria-label={`Mark as left: ${e.name}`}
                            onClick={() => {
                              exit.reset();
                              setLeaving(e);
                            }}
                          >
                            Mark as left
                          </Button>
                        )}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </CardBody>
        </Card>
      ) : null}

      {totalPages > 1 ? (
        <PaginationBar
          page={page}
          totalPages={totalPages}
          totalItems={list.data?.page.totalItems}
          onPageChange={setPage}
          aria-label="Staff pages"
        />
      ) : null}

      {leaving ? (
        <ExitEmployeeModal
          employee={leaving}
          outcome="left"
          today={todayIst()}
          warning={NO_WAY_BACK}
          saving={exit.isPending}
          error={
            exit.error &&
            (isForbidden(exit.error)
              ? ASK_OWNER
              : exit.error.message || `Could not mark ${leaving.name} as left`)
          }
          onSave={(exitDate) => handleExit(leaving, exitDate)}
          onClose={() => {
            // Closing would not stop a request already on its way.
            if (!exit.isPending) setLeaving(null);
          }}
        />
      ) : null}
    </Stack>
  );
}
