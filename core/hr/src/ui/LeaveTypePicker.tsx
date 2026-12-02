import { useState } from 'react';
import { ChoiceList, FilterDropdown } from '@inventory-platform/ui-kit';
import {
  formatDays,
  type LeaveBalance,
  type LeaveTypeResponse,
} from '@inventory-platform/hr/types';

export interface LeaveTypePickerProps {
  value: string;
  /** Active types only; inactive ones cannot take new leave. */
  types: readonly LeaveTypeResponse[];
  onChange: (leaveTypeId: string) => void;
  disabled?: boolean;
  /**
   * The chosen employee's balances for the leave year (hr-improvements R5): a paid type with a
   * known balance shows what is left, the same number as the balance table. Without them the
   * yearly quota is shown.
   */
  balances?: readonly LeaveBalance[] | null;
}

function hintFor(t: LeaveTypeResponse, balance: LeaveBalance | undefined): string {
  const pay = t.paid ? 'Paid' : 'Unpaid';
  if (t.paid && balance && balance.available != null) {
    return `${pay} · ${formatDays(balance.available)} left`;
  }
  return `${pay} · ${
    t.yearlyQuotaDays == null ? 'no limit' : `${formatDays(t.yearlyQuotaDays)} a year`
  }`;
}

/**
 * App dropdown (R13.4) for a leave type: name, with paid/unpaid and either the employee's balance
 * left or the yearly quota as a hint.
 */
export function LeaveTypePicker({
  value,
  types,
  onChange,
  disabled,
  balances,
}: LeaveTypePickerProps) {
  const [open, setOpen] = useState(false);
  const options = types.map((t) => ({
    value: t.id,
    label: t.name,
    hint: hintFor(
      t,
      balances?.find((b) => b.leaveTypeId === t.id),
    ),
  }));
  const current = types.find((t) => t.id === value);
  return (
    <FilterDropdown
      label="Leave type"
      value={current?.name ?? 'Choose'}
      open={open}
      onOpenChange={setOpen}
      disabled={disabled}
      wide
    >
      <ChoiceList
        aria-label="Leave type"
        options={options}
        value={value}
        onChange={(v) => {
          setOpen(false);
          onChange(v);
        }}
      />
    </FilterDropdown>
  );
}
