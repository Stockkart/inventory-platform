import {
  Alert,
  Box,
  Button,
  FormField,
  IconButton,
  Inline,
  Input,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableRow,
  Text,
} from '@inventory-platform/ui-kit';
import {
  MAX_ALLOWANCES,
  basicBelowHalfNote,
  formatInr,
  structureParts,
  type SalaryStructure,
} from '@inventory-platform/hr/types';

/** The structure as typed: numbers stay text until saved, so a half-typed value is not lost. */
export interface StructureDraft {
  basicPercent: string;
  hraPercent: string;
  allowances: { name: string; amount: string }[];
}

export function draftOf(s: SalaryStructure): StructureDraft {
  return {
    basicPercent: String(s.basicPercent),
    hraPercent: String(s.hraPercent ?? 0),
    allowances: (s.allowances ?? []).map((a) => ({ name: a.name, amount: String(a.amount) })),
  };
}

/** The draft as a structure (numbers parsed; NaN where not a number, the rules then refuse it). */
export function structureOf(d: StructureDraft, enabled?: boolean): SalaryStructure {
  return {
    ...(enabled === undefined ? {} : { enabled }),
    basicPercent: Number(d.basicPercent),
    hraPercent: d.hraPercent.trim() === '' ? 0 : Number(d.hraPercent),
    allowances: d.allowances.map((a) => ({ name: a.name, amount: Number(a.amount) })),
  };
}

export interface SalaryStructureFieldsProps {
  idPrefix: string;
  value: StructureDraft;
  onChange: (next: StructureDraft) => void;
  disabled?: boolean;
  /** The month's salary the preview splits. */
  previewMonthly: number;
  /** "For a salary of ₹20,000 a month" or "This person's month". */
  previewLabel: string;
}

/**
 * Basic %, HRA % of Basic and fixed allowances, with a live split of `previewMonthly`
 * (salary-structure S2–S3). The Special allowance is always the rest.
 */
export function SalaryStructureFields({
  idPrefix,
  value,
  onChange,
  disabled,
  previewMonthly,
  previewLabel,
}: SalaryStructureFieldsProps) {
  const structure = structureOf(value);
  const parts =
    Number.isFinite(structure.basicPercent) && previewMonthly > 0
      ? structureParts(structure, previewMonthly)
      : null;
  const note = Number.isFinite(structure.basicPercent) ? basicBelowHalfNote(structure) : null;
  const setAllowance = (i: number, patch: Partial<{ name: string; amount: string }>) =>
    onChange({
      ...value,
      allowances: value.allowances.map((a, j) => (j === i ? { ...a, ...patch } : a)),
    });

  return (
    <Stack gap="md">
      <Inline gap="md" flexWrap align="start">
        <FormField label="Basic (% of the month's salary)" id={`${idPrefix}-basic`}>
          <Input
            id={`${idPrefix}-basic`}
            type="number"
            inputMode="numeric"
            min={1}
            max={100}
            value={value.basicPercent}
            onChange={(e) => onChange({ ...value, basicPercent: e.target.value })}
            disabled={disabled}
          />
        </FormField>
        <FormField label="HRA (% of Basic, 0 = none)" id={`${idPrefix}-hra`}>
          <Input
            id={`${idPrefix}-hra`}
            type="number"
            inputMode="numeric"
            min={0}
            max={100}
            value={value.hraPercent}
            onChange={(e) => onChange({ ...value, hraPercent: e.target.value })}
            disabled={disabled}
          />
        </FormField>
      </Inline>

      <Stack gap="xs">
        <Text variant="label" as="span">
          Fixed allowances (₹ a month)
        </Text>
        {value.allowances.length === 0 ? (
          <Text variant="caption" color="muted">
            None. Add one for a fixed amount such as conveyance.
          </Text>
        ) : null}
        {value.allowances.map((a, i) => (
          <Inline key={i} gap="sm" align="end">
            <Box flex="1">
              <FormField label="Name" id={`${idPrefix}-allowance-name-${i}`}>
                <Input
                  id={`${idPrefix}-allowance-name-${i}`}
                  maxLength={40}
                  value={a.name}
                  placeholder="Conveyance"
                  onChange={(e) => setAllowance(i, { name: e.target.value })}
                  disabled={disabled}
                />
              </FormField>
            </Box>
            <Box flex="1">
              <FormField label="Amount (₹)" id={`${idPrefix}-allowance-amount-${i}`}>
                <Input
                  id={`${idPrefix}-allowance-amount-${i}`}
                  type="number"
                  inputMode="decimal"
                  min={0}
                  step={0.01}
                  value={a.amount}
                  onChange={(e) => setAllowance(i, { amount: e.target.value })}
                  disabled={disabled}
                />
              </FormField>
            </Box>
            <IconButton
              label={`Remove ${a.name.trim() || 'allowance'}`}
              disabled={disabled}
              onClick={() =>
                onChange({ ...value, allowances: value.allowances.filter((_, j) => j !== i) })
              }
            >
              ×
            </IconButton>
          </Inline>
        ))}
        {value.allowances.length < MAX_ALLOWANCES ? (
          <Box>
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={disabled}
              onClick={() =>
                onChange({ ...value, allowances: [...value.allowances, { name: '', amount: '' }] })
              }
            >
              Add allowance
            </Button>
          </Box>
        ) : null}
      </Stack>

      {note ? <Alert variant="info">{note}</Alert> : null}

      <Stack gap="xs" aria-label="Split preview">
        <Text variant="label" as="span">
          {previewLabel}
        </Text>
        {parts ? (
          <Table aria-label="Salary split">
            <TableBody>
              <PreviewRow label="Basic" amount={parts.basic} />
              {parts.hra > 0 ? <PreviewRow label="HRA" amount={parts.hra} /> : null}
              {parts.allowances.map((a, i) => (
                <PreviewRow key={i} label={a.name.trim() || 'Allowance'} amount={a.amount} />
              ))}
              <PreviewRow label="Special allowance (the rest)" amount={parts.special} />
            </TableBody>
          </Table>
        ) : (
          <Text variant="caption" color="muted">
            {previewMonthly > 0
              ? 'Basic, HRA and the allowances come to more than this salary.'
              : 'Enter the salary to see the split.'}
          </Text>
        )}
        <Text variant="caption" color="muted">
          Absent days and unpaid leave lower every part by the same share of the month.
        </Text>
      </Stack>
    </Stack>
  );
}

function PreviewRow({ label, amount }: { label: string; amount: number }) {
  return (
    <TableRow>
      <TableCell>{label}</TableCell>
      <TableCell>{formatInr(amount)}</TableCell>
    </TableRow>
  );
}
