import { useState } from 'react';
import {
  Alert,
  Button,
  Card,
  CardBody,
  ConfirmDialog,
  EditModal,
  FormField,
  FormRow,
  Inline,
  Input,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableEmptyRow,
  TableHead,
  TableHeaderCell,
  TableRow,
  Text,
} from '@inventory-platform/ui-kit';
import { useNotify } from '@inventory-platform/session';
import {
  MAX_BREAK_BUFFER_MINUTES,
  MAX_BREAK_MINUTES,
  MAX_SHIFTS,
  MAX_SHIFT_GRACE_MINUTES,
  MAX_SHIFT_NAME_LENGTH,
  MIN_BREAK_MINUTES,
  shiftTimes,
  type HrSettingsResponse,
  type ShiftDto,
  type WorkShift,
} from '@inventory-platform/hr/types';
import { useUpdateHrSettingsMutation } from '../queries/hooks';

const TIME = /^([01][0-9]|2[0-3]):[0-5][0-9]$/;

interface ShiftDraft {
  id?: string;
  name: string;
  workStart: string;
  workEnd: string;
  /** Blank = the shop's value. */
  breakStart: string;
  breakMinutes: string;
  breakBufferMinutes: string;
  graceMinutes: string;
}

const EMPTY: ShiftDraft = {
  name: '',
  workStart: '',
  workEnd: '',
  breakStart: '',
  breakMinutes: '',
  breakBufferMinutes: '',
  graceMinutes: '',
};

function draftOf(s: ShiftDto): ShiftDraft {
  const text = (n: number | null | undefined) => (n == null ? '' : String(n));
  return {
    id: s.id,
    name: s.name,
    workStart: s.workStart,
    workEnd: s.workEnd,
    breakStart: s.breakStart ?? '',
    breakMinutes: text(s.breakMinutes),
    breakBufferMinutes: text(s.breakBufferMinutes),
    graceMinutes: text(s.graceMinutes),
  };
}

/** The shift as it is sent back (blanks = the shop's value). */
function shiftOf(s: ShiftDto | ShiftDraft): WorkShift {
  if ('activeEmployees' in s) {
    return {
      id: s.id,
      name: s.name,
      workStart: s.workStart,
      workEnd: s.workEnd,
      breakStart: s.breakStart ?? null,
      breakMinutes: s.breakMinutes ?? null,
      breakBufferMinutes: s.breakBufferMinutes ?? null,
      graceMinutes: s.graceMinutes ?? null,
    };
  }
  const num = (v: string) => (v.trim() ? Number(v) : null);
  return {
    id: s.id ?? null,
    name: s.name.trim(),
    workStart: s.workStart,
    workEnd: s.workEnd,
    breakStart: s.breakStart || null,
    breakMinutes: num(s.breakMinutes),
    breakBufferMinutes: num(s.breakBufferMinutes),
    graceMinutes: num(s.graceMinutes),
  };
}

/** Longest shift or own hours (employee-shifts S1.1, D9). */
const MAX_HOURS_MINUTES = 16 * 60;

/** Minutes from start to end (HH:mm), into the next morning when the end is earlier. */
export function hoursLength(start: string, end: string): number {
  const m = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
  const length = m(end) - m(start);
  return length < 0 ? length + 24 * 60 : length;
}

function wholeIn(raw: string, min: number, max: number): boolean {
  if (!raw.trim()) return true;
  const n = Number(raw);
  return Number.isInteger(n) && n >= min && n <= max;
}

/** The same rules as the backend `HrSettingsValidator.validateShifts` (the break-inside check stays there). */
export function shiftDraftError(d: ShiftDraft, others: readonly ShiftDto[]): string | null {
  const name = d.name.trim();
  if (!name) return 'Give the shift a name';
  if (name.length > MAX_SHIFT_NAME_LENGTH) {
    return `A shift name may have at most ${MAX_SHIFT_NAME_LENGTH} characters`;
  }
  if (others.some((o) => o.id !== d.id && o.name.trim().toLowerCase() === name.toLowerCase())) {
    return `There is already a shift called ${name}`;
  }
  if (!TIME.test(d.workStart) || !TIME.test(d.workEnd)) {
    return 'Set when the shift starts and ends, like 07:00 and 15:00';
  }
  if (d.workStart === d.workEnd) return 'A shift must end at another time than it starts';
  // employee-shifts D9, S6.1: an end earlier than the start is the next morning, up to 16 hours
  if (hoursLength(d.workStart, d.workEnd) > MAX_HOURS_MINUTES) {
    return 'A shift may be at most 16 hours long';
  }
  if (d.breakStart && !TIME.test(d.breakStart)) return 'Break start must be a time like 13:00';
  if (!wholeIn(d.breakMinutes, MIN_BREAK_MINUTES, MAX_BREAK_MINUTES)) {
    return `Break length must be ${MIN_BREAK_MINUTES} to ${MAX_BREAK_MINUTES} minutes`;
  }
  if (!wholeIn(d.breakBufferMinutes, 0, MAX_BREAK_BUFFER_MINUTES)) {
    return `Break buffer must be 0 to ${MAX_BREAK_BUFFER_MINUTES} minutes`;
  }
  if (!wholeIn(d.graceMinutes, 0, MAX_SHIFT_GRACE_MINUTES)) {
    return `Grace must be 0 to ${MAX_SHIFT_GRACE_MINUTES} minutes`;
  }
  return null;
}

function peopleLabel(n: number): string {
  return `${n} ${n === 1 ? 'person' : 'people'}`;
}

/** "13:00, 30 min", the shop's values filling the blanks; "No break" when neither has one. */
function breakLabel(s: ShiftDto, shop: HrSettingsResponse): string {
  const start = s.breakStart ?? shop.breakStart;
  const minutes = s.breakMinutes ?? shop.breakMinutes;
  return start && minutes != null ? `${start}, ${minutes} min` : 'No break';
}

/** "4 employees are on Morning. Move them first." (D6), the server's words. */
export function shiftInUseMessage(s: ShiftDto): string {
  const n = s.activeEmployees;
  return `${n === 1 ? '1 employee is' : `${n} employees are`} on ${s.name}. Move them first.`;
}

export interface ShiftsCardProps {
  settings: HrSettingsResponse;
  readOnly: boolean;
}

/**
 * HR settings → Attendance → Shifts (employee-shifts S1, S4.1): named hours such as "Morning
 * 07:00–15:00" with their own break and grace (blank = the shop's). Saved with the HR settings
 * (MANAGE_SETTINGS); a shift someone is on today or later cannot be deleted (D6). Shifts are given
 * to people on the Employees page.
 */
export function ShiftsCard({ settings, readOnly }: ShiftsCardProps) {
  const save = useUpdateHrSettingsMutation();
  const shifts = settings.shifts ?? [];
  const [draft, setDraft] = useState<ShiftDraft | null>(null);
  const [draftError, setDraftError] = useState<string | null>(null);
  const [removing, setRemoving] = useState<ShiftDto | null>(null);

  const send = (next: WorkShift[], done: string, after: () => void) =>
    save.mutate(
      { shifts: next, revision: settings.revision ?? null },
      {
        onSuccess: () => {
          useNotify.success(done);
          after();
        },
        onError: (err) => {
          if (draft) setDraftError(err.message || 'Could not save the shift');
          else useNotify.error(err.message || 'Could not save the shifts');
        },
      },
    );

  const handleSave = () => {
    if (!draft) return;
    const problem = shiftDraftError(draft, shifts);
    if (problem) {
      setDraftError(problem);
      return;
    }
    setDraftError(null);
    const edited = shiftOf(draft);
    const next = draft.id
      ? shifts.map((s) => (s.id === draft.id ? edited : shiftOf(s)))
      : [...shifts.map(shiftOf), edited];
    send(next, draft.id ? 'Shift updated' : 'Shift added', () => setDraft(null));
  };

  const handleRemove = () => {
    if (!removing) return;
    const next = shifts.filter((s) => s.id !== removing.id).map(shiftOf);
    send(next, `${removing.name} deleted`, () => setRemoving(null));
  };

  const shopHours = `${settings.workStart ?? '09:00'}–${settings.workEnd ?? '21:00'}`;
  const colSpan = readOnly ? 5 : 6;

  return (
    <Card>
      <CardBody>
        <Stack gap="md">
          <Inline gap="sm" justify="between" flexWrap>
            <Stack gap="xs">
              <Text variant="heading4" as="h3">
                Shifts
              </Text>
              <Text variant="caption" color="muted">
                Named working hours, such as Morning and Evening. Give them to people on the
                Employees page. Anyone without a shift works the shop&apos;s hours ({shopHours}).
              </Text>
            </Stack>
            {readOnly ? null : (
              <Button
                type="button"
                size="sm"
                variant="solid"
                disabled={shifts.length >= MAX_SHIFTS}
                onClick={() => {
                  setDraft({ ...EMPTY });
                  setDraftError(null);
                }}
              >
                Add shift
              </Button>
            )}
          </Inline>
          {shifts.length >= MAX_SHIFTS && !readOnly ? (
            <Text variant="caption" color="muted">
              A shop can have up to {MAX_SHIFTS} shifts.
            </Text>
          ) : null}

          <Table aria-label="Shifts">
            <TableHead>
              <TableRow>
                <TableHeaderCell>Name</TableHeaderCell>
                <TableHeaderCell>Hours</TableHeaderCell>
                <TableHeaderCell>Break</TableHeaderCell>
                <TableHeaderCell>Late after</TableHeaderCell>
                <TableHeaderCell>On it today</TableHeaderCell>
                {readOnly ? null : <TableHeaderCell>Actions</TableHeaderCell>}
              </TableRow>
            </TableHead>
            <TableBody>
              {shifts.length === 0 ? (
                <TableEmptyRow colSpan={colSpan} message="No shifts yet" />
              ) : (
                shifts.map((s) => (
                  <TableRow key={s.id}>
                    <TableCell>{s.name}</TableCell>
                    <TableCell>{shiftTimes(s)}</TableCell>
                    <TableCell>{breakLabel(s, settings)}</TableCell>
                    <TableCell>
                      {(s.graceMinutes ?? settings.graceMinutes ?? 0).toString()} min
                    </TableCell>
                    <TableCell>{peopleLabel(s.activeEmployees ?? 0)}</TableCell>
                    {readOnly ? null : (
                      <TableCell>
                        <Inline gap="xs">
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            aria-label={`Edit ${s.name}`}
                            onClick={() => {
                              setDraft(draftOf(s));
                              setDraftError(null);
                            }}
                          >
                            Edit
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            aria-label={`Delete ${s.name}`}
                            disabled={save.isPending}
                            onClick={() =>
                              s.activeEmployees > 0
                                ? useNotify.error(shiftInUseMessage(s))
                                : setRemoving(s)
                            }
                          >
                            Delete
                          </Button>
                        </Inline>
                      </TableCell>
                    )}
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </Stack>
      </CardBody>

      <EditModal
        open={draft !== null}
        title={draft?.id ? 'Edit shift' : 'Add shift'}
        onClose={() => setDraft(null)}
        onCancel={() => setDraft(null)}
        onSave={handleSave}
        saving={save.isPending}
        error={draftError}
        saveLabel={draft?.id ? 'Save' : 'Add'}
      >
        {draft ? (
          <Stack gap="sm">
            {draft.id ? (
              <Alert variant="info">
                Changed times apply to every day on this shift, except days in a closed or finalised
                pay month.
              </Alert>
            ) : null}
            <FormField label="Shift name" id="hr-shift-name" required>
              <Input
                id="hr-shift-name"
                value={draft.name}
                maxLength={MAX_SHIFT_NAME_LENGTH}
                placeholder="For example Morning"
                onChange={(e) => setDraft({ ...draft, name: e.target.value })}
              />
            </FormField>
            <FormRow>
              <FormField label="Starts at" id="hr-shift-start" required>
                <Input
                  id="hr-shift-start"
                  type="time"
                  value={draft.workStart}
                  onChange={(e) => setDraft({ ...draft, workStart: e.target.value })}
                />
              </FormField>
              <FormField
                label="Ends at"
                id="hr-shift-end"
                required
                hint="Earlier than the start means the next morning (a night shift), up to 16 hours."
              >
                <Input
                  id="hr-shift-end"
                  type="time"
                  value={draft.workEnd}
                  onChange={(e) => setDraft({ ...draft, workEnd: e.target.value })}
                />
              </FormField>
            </FormRow>
            <Text variant="caption" color="muted">
              Leave the boxes below empty to use the shop&apos;s values.
            </Text>
            <FormField
              label="Late after (grace minutes)"
              id="hr-shift-grace"
              hint={`Shop: ${settings.graceMinutes ?? 0} min.`}
            >
              <Input
                id="hr-shift-grace"
                type="number"
                inputMode="numeric"
                min={0}
                max={MAX_SHIFT_GRACE_MINUTES}
                value={draft.graceMinutes}
                onChange={(e) => setDraft({ ...draft, graceMinutes: e.target.value })}
              />
            </FormField>
            <FormRow>
              <FormField
                label="Break starts at"
                id="hr-shift-break-start"
                hint={settings.breakStart ? `Shop: ${settings.breakStart}.` : 'Shop: no break.'}
              >
                <Input
                  id="hr-shift-break-start"
                  type="time"
                  value={draft.breakStart}
                  onChange={(e) => setDraft({ ...draft, breakStart: e.target.value })}
                />
              </FormField>
              <FormField
                label="Break length (minutes)"
                id="hr-shift-break-minutes"
                hint={
                  settings.breakMinutes != null ? `Shop: ${settings.breakMinutes} min.` : undefined
                }
              >
                <Input
                  id="hr-shift-break-minutes"
                  type="number"
                  inputMode="numeric"
                  min={MIN_BREAK_MINUTES}
                  max={MAX_BREAK_MINUTES}
                  value={draft.breakMinutes}
                  onChange={(e) => setDraft({ ...draft, breakMinutes: e.target.value })}
                />
              </FormField>
            </FormRow>
            <FormField
              label="Break buffer (minutes)"
              id="hr-shift-break-buffer"
              hint="Extra minutes after the break before someone is late from break."
            >
              <Input
                id="hr-shift-break-buffer"
                type="number"
                inputMode="numeric"
                min={0}
                max={MAX_BREAK_BUFFER_MINUTES}
                value={draft.breakBufferMinutes}
                onChange={(e) => setDraft({ ...draft, breakBufferMinutes: e.target.value })}
              />
            </FormField>
          </Stack>
        ) : null}
      </EditModal>

      <ConfirmDialog
        open={removing !== null}
        title={removing ? `Delete ${removing.name}?` : 'Delete shift?'}
        message={
          <Text>
            Days already worked on this shift will use the shop&apos;s hours. Someone given it from
            a later date has to be moved first.
          </Text>
        }
        confirmLabel="Delete"
        cancelLabel="Keep it"
        loading={save.isPending}
        onConfirm={handleRemove}
        onCancel={() => setRemoving(null)}
      />
    </Card>
  );
}
