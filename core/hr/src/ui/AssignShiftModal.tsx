import { useEffect, useState } from 'react';
import {
  Alert,
  ChoiceList,
  EditModal,
  FormField,
  Input,
  Stack,
  Text,
} from '@inventory-platform/ui-kit';
import { useNotify } from '@inventory-platform/session';
import {
  MAX_SHIFT_CHANGE_EMPLOYEES,
  shiftTimes,
  todayIso,
  type EmployeeResponse,
  type ShiftDto,
} from '@inventory-platform/hr/types';
import { useChangeShiftsMutation } from '../queries/hooks';

/** The picker's value for "Shop hours" (a shift id is never empty). */
const SHOP_HOURS = '';

/** Own hours or an own break: giving a shift clears them (employee-shifts D7). */
export function hasOwnHours(
  e: Pick<
    EmployeeResponse,
    'workStart' | 'workEnd' | 'breakStart' | 'breakMinutes' | 'breakBufferMinutes'
  >,
): boolean {
  return (
    !!e.workStart ||
    !!e.workEnd ||
    !!e.breakStart ||
    e.breakMinutes != null ||
    e.breakBufferMinutes != null
  );
}

export interface AssignShiftModalProps {
  open: boolean;
  /** The people to change; one for the employee page's "Change shift". */
  employees: readonly EmployeeResponse[];
  shifts: readonly ShiftDto[];
  /** Preselected choice; null = Shop hours. */
  initialShiftId?: string | null;
  onClose: () => void;
  /** After a save that changed at least one person. */
  onDone?: () => void;
}

/**
 * "Assign shift" (employee-shifts S2.2, S4.2, D3, D7): a shift or Shop hours, from a date (today by
 * default). Says how many of the people have own hours, which the change clears.
 */
export function AssignShiftModal({
  open,
  employees,
  shifts,
  initialShiftId = null,
  onClose,
  onDone,
}: AssignShiftModalProps) {
  const change = useChangeShiftsMutation();
  const [shiftId, setShiftId] = useState<string>(initialShiftId ?? SHOP_HOURS);
  const [from, setFrom] = useState(() => todayIso());
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setShiftId(initialShiftId ?? SHOP_HOURS);
      setFrom(todayIso());
      setError(null);
    }
  }, [open, initialShiftId]);

  const count = employees.length;
  const withOwn = employees.filter(hasOwnHours).length;
  const one = count === 1 ? employees[0] : null;
  const title = one ? `Change shift for ${one.name}` : `Assign shift to ${count} people`;

  const handleSave = () => {
    if (count === 0) {
      setError('Choose at least one employee');
      return;
    }
    if (count > MAX_SHIFT_CHANGE_EMPLOYEES) {
      setError(`Choose at most ${MAX_SHIFT_CHANGE_EMPLOYEES} people at a time`);
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(from)) {
      setError('Choose the date the shift starts');
      return;
    }
    setError(null);
    change.mutate(
      { employeeIds: employees.map((e) => e.id), shiftId: shiftId || null, from },
      {
        onSuccess: (r) => {
          const what = shiftId
            ? shifts.find((s) => s.id === shiftId)?.name ?? 'the shift'
            : 'shop hours';
          const skipped = r.skipped > 0 ? ` ${r.skipped} who left were skipped.` : '';
          useNotify.success(
            `${r.changed} ${r.changed === 1 ? 'person' : 'people'} on ${what}.${skipped}`,
          );
          onDone?.();
          onClose();
        },
        onError: (err) => setError(err.message || 'Could not change the shift'),
      },
    );
  };

  const options = [
    ...shifts.map((s) => ({ value: s.id, label: `${s.name} (${shiftTimes(s)})` })),
    { value: SHOP_HOURS, label: 'Shop hours' },
  ];

  return (
    <EditModal
      open={open}
      title={title}
      onClose={onClose}
      onCancel={onClose}
      onSave={handleSave}
      saving={change.isPending}
      error={error}
      saveLabel={one ? 'Change shift' : 'Assign shift'}
    >
      <Stack gap="sm">
        <Stack gap="xs">
          <Text variant="label" as="span">
            Shift
          </Text>
          <ChoiceList aria-label="Shift" options={options} value={shiftId} onChange={setShiftId} />
          {shifts.length === 0 ? (
            <Text variant="caption" color="muted">
              No shifts yet. Add them in HR settings → Attendance → Shifts.
            </Text>
          ) : null}
        </Stack>
        <FormField
          label="From"
          id="hr-assign-shift-from"
          hint="Days before this date keep the hours they had."
        >
          <Input
            id="hr-assign-shift-from"
            type="date"
            value={from}
            onChange={(e) => setFrom(e.target.value)}
          />
        </FormField>
        {withOwn > 0 ? (
          <Alert variant="warning">
            {one
              ? `${one.name} has own hours. This change removes them.`
              : `${withOwn} of ${count} people have own hours. This change removes them.`}
          </Alert>
        ) : null}
      </Stack>
    </EditModal>
  );
}
