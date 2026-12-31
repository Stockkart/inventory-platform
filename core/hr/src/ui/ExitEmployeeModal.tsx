import { useState } from 'react';
import { Alert, EditModal, FormField, Input, Stack } from '@inventory-platform/ui-kit';
import { todayIso, type EmployeeResponse } from '@inventory-platform/hr/types';

export interface ExitEmployeeModalProps {
  employee: EmployeeResponse;
  /** The screen's word for it: "Mark as exited" or "Mark as left". */
  outcome: 'exited' | 'left';
  /** Today, yyyy-MM-dd, where a later date is refused; left out = any date from the join date. */
  today?: string;
  /** Shown above the date. */
  warning?: string;
  saving: boolean;
  /** Why the save failed; the dialog shows a wrong date itself. */
  error?: string | null;
  onSave: (exitDate: string) => void;
  onClose: () => void;
}

/** Asks for the last working day before an employee is marked as gone. Mount it to open it. */
export function ExitEmployeeModal({
  employee,
  outcome,
  today,
  warning,
  saving,
  error,
  onSave,
  onClose,
}: ExitEmployeeModalProps) {
  const [exitDate, setExitDate] = useState(() => today ?? todayIso());
  const [dateError, setDateError] = useState<string | null>(null);

  const handleSave = () => {
    let problem: string | null = null;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(exitDate)) {
      problem = 'Exit date must be a date like 2025-04-30';
    } else if (employee.joinDate && exitDate < employee.joinDate) {
      problem = 'Exit date cannot be before the join date';
    } else if (today && exitDate > today) {
      problem = 'Exit date cannot be after today';
    }
    setDateError(problem);
    if (!problem) onSave(exitDate);
  };

  return (
    <EditModal
      open
      title={`Mark ${employee.name} as ${outcome}`}
      onClose={onClose}
      onCancel={onClose}
      onSave={handleSave}
      saving={saving}
      error={dateError ?? error}
      saveLabel={`Mark as ${outcome}`}
    >
      <Stack gap="md">
        {warning ? <Alert variant="warning">{warning}</Alert> : null}
        <FormField label="Last working day" id="hr-exit-date">
          <Input
            id="hr-exit-date"
            type="date"
            value={exitDate}
            min={employee.joinDate ?? undefined}
            max={today}
            onChange={(e) => setExitDate(e.target.value)}
          />
        </FormField>
      </Stack>
    </EditModal>
  );
}
