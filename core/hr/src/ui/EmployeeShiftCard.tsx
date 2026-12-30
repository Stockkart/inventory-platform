import { useState } from 'react';
import { Box, Button, Card, CardBody, Inline, Stack, Text } from '@inventory-platform/ui-kit';
import {
  formatDate,
  shiftColumnLabel,
  shiftTimes,
  type EmployeeResponse,
  type HrSettingsResponse,
  type ShiftChangeEntry,
} from '@inventory-platform/hr/types';
import { useHrAccess } from '../access/useHrAccess';
import { useHrSettingsQuery } from '../queries/hooks';
import { AssignShiftModal } from './AssignShiftModal';

/** "Morning (07:00–15:00)", "Own hours (10:00–18:00)" or "Shop hours (09:00–21:00)" for today. */
export function todayHoursText(e: EmployeeResponse, settings?: HrSettingsResponse | null): string {
  const label = shiftColumnLabel(e);
  if (e.hoursSource === 'OWN' && e.workStart && e.workEnd) {
    return `${label} (${shiftTimes({ workStart: e.workStart, workEnd: e.workEnd })})`;
  }
  if (e.hoursSource === 'SHIFT' && e.shiftToday) {
    const shift = settings?.shifts?.find((s) => s.id === e.shiftToday?.id);
    return shift ? `${label} (${shiftTimes(shift)})` : label;
  }
  return settings?.workStart && settings.workEnd
    ? `${label} (${settings.workStart}–${settings.workEnd})`
    : label;
}

/** One history line: the shift's name, "Shop hours", or a shift deleted since. */
function entryText(c: ShiftChangeEntry): string {
  if (!c.shiftId) return 'Shop hours';
  return c.shiftName ?? "A deleted shift (shop's hours)";
}

export interface EmployeeShiftCardProps {
  employee: EmployeeResponse;
}

/**
 * Employee page → Shift (employee-shifts S2.3, S4.3, D8): the hours that apply today and where they
 * come from, the shift history (newest first), and "Change shift" for ADD_EDIT_EMPLOYEES. Entries
 * are never removed; a later one replaces them (S2.4).
 */
export function EmployeeShiftCard({ employee }: EmployeeShiftCardProps) {
  const { can } = useHrAccess();
  const canEdit = can('ADD_EDIT_EMPLOYEES') && employee.status === 'ACTIVE';
  const settings = useHrSettingsQuery();
  const [open, setOpen] = useState(false);
  const history = [...(employee.shiftChanges ?? [])].reverse();

  return (
    <Card>
      <CardBody>
        <Stack gap="sm">
          <Inline gap="sm" justify="between" flexWrap>
            <Stack gap="xs">
              <Text variant="heading4" as="h3">
                Shift
              </Text>
              <Text variant="caption" color="muted">
                Late marks, half days, overtime and the automatic check-out use these hours.
              </Text>
            </Stack>
            {canEdit ? (
              <Button type="button" variant="outline" size="sm" onClick={() => setOpen(true)}>
                Change shift
              </Button>
            ) : null}
          </Inline>
          <Text>Today: {todayHoursText(employee, settings.data)}</Text>
          {employee.hoursSource === 'OWN' && employee.shiftToday ? (
            <Text variant="caption" color="muted">
              Own hours win over the shift {employee.shiftToday.name}.
            </Text>
          ) : null}
          {history.length > 0 ? (
            <Stack as="ul" gap="xs" aria-label="Shift history">
              {history.map((c) => (
                <Box as="li" key={c.from}>
                  <Text variant="caption" color="secondary">
                    From {formatDate(c.from)}: {entryText(c)}
                  </Text>
                </Box>
              ))}
            </Stack>
          ) : (
            <Text variant="caption" color="muted">
              No shift given yet.
            </Text>
          )}
        </Stack>
      </CardBody>
      {canEdit ? (
        <AssignShiftModal
          open={open}
          employees={[employee]}
          shifts={settings.data?.shifts ?? []}
          initialShiftId={employee.shiftToday?.id ?? null}
          onClose={() => setOpen(false)}
        />
      ) : null}
    </Card>
  );
}
