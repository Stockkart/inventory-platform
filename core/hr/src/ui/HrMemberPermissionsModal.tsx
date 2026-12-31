import { useState } from 'react';
import {
  Alert,
  Box,
  Button,
  CenteredLoader,
  Checkbox,
  EditModal,
  Inline,
  Stack,
  Text,
} from '@inventory-platform/ui-kit';
import { useNotify } from '@inventory-platform/session';
import {
  HR_GRID_ROLE_LABELS,
  HR_PERMISSIONS,
  HR_PERMISSION_LABELS,
  lockedPermissions,
  togglePermission,
  type HrGridRole,
  type HrPermission,
} from '@inventory-platform/hr/types';
import { useHrRolePermissionsQuery, useUpdateHrMemberPermissionsMutation } from '../queries/hooks';
import { GRID_PERMISSIONS } from './HrRolePermissionsCard';

/** The HR menu's pages and what can be allowed on each. */
const PAGE_GROUPS: ReadonlyArray<{ title: string; permissions: readonly HrPermission[] }> = [
  { title: 'Employees', permissions: ['VIEW_EMPLOYEES', 'ADD_EDIT_EMPLOYEES', 'VIEW_SALARIES'] },
  {
    title: 'Attendance and attendance requests',
    permissions: ['VIEW_ATTENDANCE', 'MARK_ATTENDANCE'],
  },
  { title: 'Leave', permissions: ['APPROVE_LEAVE'] },
  { title: 'Notices', permissions: ['SEND_NOTICES'] },
  { title: 'Payroll', permissions: ['RUN_PAYROLL', 'RECORD_PAYMENTS'] },
  { title: 'Advances', permissions: ['MANAGE_ADVANCES'] },
  { title: 'Settings', permissions: ['MANAGE_SETTINGS'] },
];

export interface HrMemberPermissionsModalProps {
  userId: string;
  name: string;
  role: HrGridRole;
  onClose: () => void;
}

/** Owner only: what one person may do on each HR page, instead of what their role allows. */
export function HrMemberPermissionsModal({
  userId,
  name,
  role,
  onClose,
}: HrMemberPermissionsModalProps) {
  const grid = useHrRolePermissionsQuery();
  const save = useUpdateHrMemberPermissionsMutation();
  const [draft, setDraft] = useState<HrPermission[] | null>(null);

  const roleLabel = HR_GRID_ROLE_LABELS[role];
  const own = grid.data?.members?.find((m) => m.userId === userId && m.role === role);
  const value = draft ?? own?.permissions ?? grid.data?.roles[role] ?? [];
  const requires = grid.data?.requires ?? {};
  const locked = lockedPermissions(value, requires);

  const submit = (permissions: HrPermission[] | null) =>
    save.mutate(
      { userId, body: permissions && { permissions, knownPermissions: GRID_PERMISSIONS } },
      {
        onSuccess: () => {
          useNotify.success(`HR access updated for ${name}`);
          onClose();
        },
      },
    );

  return (
    <EditModal
      open
      title={`HR access for ${name}`}
      onClose={onClose}
      onCancel={onClose}
      onSave={() => (draft ? submit(draft) : onClose())}
      saving={save.isPending}
      error={save.error?.message}
    >
      {grid.isLoading ? <CenteredLoader label="Loading permissions…" /> : null}
      {grid.error ? <Alert variant="danger">{grid.error.message}</Alert> : null}
      {grid.data ? (
        <Stack gap="md">
          <Text variant="caption" color="muted">
            {own
              ? `${name} has their own access. Changes to the ${roleLabel} role do not affect them.`
              : `${name} has the same access as every ${roleLabel}. Saving a change here gives them their own.`}
          </Text>
          {PAGE_GROUPS.map((group) => (
            <Box key={group.title} role="group" aria-label={group.title}>
              <Stack gap="xs">
                <Text variant="heading4" as="h3">
                  {group.title}
                </Text>
                {group.permissions.map((permission) => (
                  <Checkbox
                    key={permission}
                    id={`hr-member-${permission}`}
                    label={HR_PERMISSION_LABELS[permission]}
                    checked={value.includes(permission)}
                    disabled={save.isPending || locked.has(permission)}
                    onChange={(e) =>
                      setDraft(
                        togglePermission(
                          value,
                          permission,
                          e.target.checked,
                          requires,
                          HR_PERMISSIONS,
                        ),
                      )
                    }
                  />
                ))}
              </Stack>
            </Box>
          ))}
          <Text variant="caption" color="muted">
            A greyed-out tick is needed by something else that is ticked.
          </Text>
          {own ? (
            <Inline>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={save.isPending}
                onClick={() => submit(null)}
              >
                {`Reset to ${roleLabel} access`}
              </Button>
            </Inline>
          ) : null}
        </Stack>
      ) : null}
    </EditModal>
  );
}
