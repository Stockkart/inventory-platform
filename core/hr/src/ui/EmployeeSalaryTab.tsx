import { useState } from 'react';
import {
  Button,
  Card,
  Checkbox,
  CardBody,
  EditModal,
  FormField,
  Inline,
  Input,
  MonthPicker,
  SegmentedControl,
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
  DEFAULT_SALARY_STRUCTURE,
  ctcPreview,
  PAY_TYPE_LABELS,
  currentMonth,
  formatInr,
  formatMonth,
  formatPay,
  monthlyRate,
  payAmountLabel,
  salaryAmountError,
  structureError,
  structureParts,
  type EmployeeResponse,
  type PayType,
  type SalaryRevisionResponse,
} from '@inventory-platform/hr/types';
import { useHrAccess } from '../access/useHrAccess';
import { useAddSalaryRevisionMutation, useHrSettingsQuery } from '../queries/hooks';
import {
  SalaryStructureFields,
  draftOf,
  structureOf,
  type StructureDraft,
} from './SalaryStructureFields';

/** "Shop's split", "Own: Basic 40 %, HRA 50 %, 1 allowance", "One amount" for the history table. */
function splitText(r: SalaryRevisionResponse, shopSplits: boolean): string {
  if (r.payType === 'DAILY') return 'One amount';
  if (r.structure) {
    const n = r.structure.allowances?.length ?? 0;
    return [
      `Own: Basic ${r.structure.basicPercent}%`,
      r.structure.hraPercent ? `HRA ${r.structure.hraPercent}%` : null,
      n ? `${n} allowance${n === 1 ? '' : 's'}` : null,
    ]
      .filter(Boolean)
      .join(', ');
  }
  return shopSplits ? "Shop's split" : 'One amount';
}

const PAY_TYPE_OPTIONS = (Object.keys(PAY_TYPE_LABELS) as PayType[]).map((value) => ({
  value,
  label: PAY_TYPE_LABELS[value],
}));

export interface EmployeeSalaryTabProps {
  employee: EmployeeResponse;
}

/**
 * Salary tab (R4.12): history of pay changes and "Change salary from month". Only rendered for
 * VIEW_SALARIES users on an employee whose pay was not withheld (the page checks both).
 */
export function EmployeeSalaryTab({ employee }: EmployeeSalaryTabProps) {
  const { can } = useHrAccess();
  const canChange = can('ADD_EDIT_EMPLOYEES') && employee.status === 'ACTIVE';
  const add = useAddSalaryRevisionMutation();
  const [open, setOpen] = useState(false);
  const [month, setMonth] = useState(currentMonth());
  const [payType, setPayType] = useState<PayType>(employee.payType ?? 'MONTHLY');
  const [amount, setAmount] = useState('');
  const [own, setOwn] = useState(false);
  const [ownDraft, setOwnDraft] = useState<StructureDraft>(() => draftOf(DEFAULT_SALARY_STRUCTURE));
  const [error, setError] = useState<string | null>(null);
  const settings = useHrSettingsQuery(true);
  const shop = settings.data?.salaryStructure ?? null;
  const shopSplits = Boolean(shop?.enabled);
  const amountNumber = Number(amount);
  const canSplit = payType !== 'DAILY';
  const splitInUse = canSplit && own ? structureOf(ownDraft) : shopSplits ? shop : null;
  // a yearly CTC pays the employer's PF and ESI out of it first (statutory T6)
  const ctc =
    payType === 'ANNUAL' && amountNumber > 0
      ? ctcPreview(amountNumber, splitInUse, settings.data?.statutory, employee.statutory)
      : null;
  const monthly = ctc
    ? ctc.monthly
    : amount.trim() && amountNumber > 0
    ? monthlyRate(payType, amountNumber)
    : 0;
  const statutoryOn = Boolean(
    settings.data?.statutory?.pfEnabled || settings.data?.statutory?.esiEnabled,
  );
  const shopParts =
    canSplit && shopSplits && shop && monthly > 0 ? structureParts(shop, monthly) : undefined;

  // Newest first; YYYY-MM strings sort as dates.
  const revisions = [...(employee.salaryRevisions ?? [])].sort((a, b) =>
    b.effectiveFrom.localeCompare(a.effectiveFrom),
  );
  const replacing = revisions.some((r) => r.effectiveFrom === month);

  const handleSave = () => {
    const problem = salaryAmountError(amount);
    if (problem) {
      setError(problem);
      return;
    }
    const structure = canSplit && own ? structureOf(ownDraft) : null;
    if (structure) {
      const bad =
        structureError(structure) ??
        (structureParts(structure, monthly) == null
          ? "Basic, HRA and the allowances come to more than the month's salary"
          : null);
      if (bad) {
        setError(bad);
        return;
      }
    }
    setError(null);
    add.mutate(
      {
        id: employee.id,
        body: { effectiveFrom: month, payType, amount: Number(amount), structure },
      },
      {
        onSuccess: () => {
          useNotify.success(`New pay applies from ${formatMonth(month)}`);
          setOpen(false);
        },
        onError: (err) => useNotify.error(err.message || 'Could not change the salary'),
      },
    );
  };

  return (
    <Stack gap="md">
      <Card>
        <CardBody>
          <Stack gap="md">
            <Inline gap="sm" justify="between" flexWrap>
              <Stack gap="xs">
                <Text variant="heading4" as="h3">
                  Pay
                </Text>
                <Text>This month: {formatPay(employee.payType, employee.salaryAmount)}</Text>
              </Stack>
              {canChange ? (
                <Button
                  type="button"
                  variant="solid"
                  onClick={() => {
                    setMonth(currentMonth());
                    setPayType(employee.payType ?? 'MONTHLY');
                    setAmount('');
                    const current = revisions[0]?.structure ?? null;
                    setOwn(Boolean(current));
                    setOwnDraft(draftOf(current ?? shop ?? DEFAULT_SALARY_STRUCTURE));
                    setError(null);
                    setOpen(true);
                  }}
                >
                  Change salary from month
                </Button>
              ) : null}
            </Inline>

            <Table aria-label="Salary history">
              <TableHead>
                <TableRow>
                  <TableHeaderCell>From</TableHeaderCell>
                  <TableHeaderCell>Pay type</TableHeaderCell>
                  <TableHeaderCell>Amount</TableHeaderCell>
                  <TableHeaderCell>Split</TableHeaderCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {revisions.length === 0 ? (
                  <TableEmptyRow colSpan={4} message="No pay set yet" />
                ) : (
                  revisions.map((r) => (
                    <TableRow key={r.effectiveFrom}>
                      <TableCell>{formatMonth(r.effectiveFrom)}</TableCell>
                      <TableCell>{r.payType ? PAY_TYPE_LABELS[r.payType] : '—'}</TableCell>
                      <TableCell>{formatInr(r.amount)}</TableCell>
                      <TableCell>{splitText(r, shopSplits)}</TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </Stack>
        </CardBody>
      </Card>

      <EditModal
        open={open}
        title="Change salary"
        onClose={() => setOpen(false)}
        onCancel={() => setOpen(false)}
        onSave={handleSave}
        saving={add.isPending}
        error={error}
        saveLabel="Save new pay"
      >
        <Stack gap="sm">
          <MonthPicker label="New pay starts in" value={month} onChange={setMonth} />
          <Text variant="caption" color="muted">
            {replacing
              ? `This replaces the pay already set from ${formatMonth(month)}.`
              : `Months before ${formatMonth(month)} keep the old pay.`}
          </Text>
          <SegmentedControl
            aria-label="Pay type"
            value={payType}
            options={PAY_TYPE_OPTIONS}
            onChange={setPayType}
          />
          <FormField label={payAmountLabel(payType)} id="hr-salary-revision-amount">
            <Input
              id="hr-salary-revision-amount"
              type="number"
              inputMode="decimal"
              min={0}
              step={0.01}
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
            />
          </FormField>
          {ctc && monthly > 0 ? (
            <Text variant="caption" color="secondary" role="status">
              {ctc.employerPf + ctc.employerEsi > 0
                ? `= ${formatInr(monthly)} a month: CTC ÷ 12 is ${formatInr(
                    ctc.ctcMonth,
                  )}, less your ${[
                    ctc.employerPf ? `PF ${formatInr(ctc.employerPf)}` : null,
                    ctc.employerEsi ? `ESI ${formatInr(ctc.employerEsi)}` : null,
                  ]
                    .filter(Boolean)
                    .join(' and ')}.`
                : statutoryOn
                ? `= ${formatInr(monthly)} a month (CTC ÷ 12).`
                : `= ${formatInr(
                    monthly,
                  )} a month (CTC ÷ 12). Once PF and ESI are switched on, the employer's share comes out of this first.`}
            </Text>
          ) : null}
          {canSplit ? (
            <Stack gap="sm">
              <Checkbox
                label="Give this person their own split"
                checked={own}
                onChange={(e) => setOwn(e.target.checked)}
              />
              {own ? (
                <SalaryStructureFields
                  idPrefix="hr-own-structure"
                  value={ownDraft}
                  onChange={setOwnDraft}
                  previewMonthly={monthly}
                  previewLabel="This person's month"
                />
              ) : (
                <Text variant="caption" color="muted">
                  {!shopSplits
                    ? 'The shop pays salaries as one amount (HR settings → Salary structure).'
                    : shopParts === null
                    ? "The shop's allowances come to more than this salary, so it is paid as one amount. Give this person their own split."
                    : "Uses the shop's split."}
                </Text>
              )}
            </Stack>
          ) : null}
        </Stack>
      </EditModal>
    </Stack>
  );
}
