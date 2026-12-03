import { useEffect, useState } from 'react';
import { Button, Card, CardBody, Inline, Stack, Switch, Text } from '@inventory-platform/ui-kit';
import { useNotify } from '@inventory-platform/session';
import {
  DEFAULT_SALARY_STRUCTURE,
  structureError,
  type HrSettingsResponse,
} from '@inventory-platform/hr/types';
import { useUpdateHrSettingsMutation } from '../queries/hooks';
import {
  SalaryStructureFields,
  draftOf,
  structureOf,
  type StructureDraft,
} from './SalaryStructureFields';

/** The example salary the shop's split is shown for. */
const EXAMPLE_MONTHLY = 20000;

export interface SalaryStructureCardProps {
  settings: HrSettingsResponse;
  readOnly: boolean;
}

/**
 * The shop's salary structure (salary-structure S2): off until switched on, so current payslips
 * keep one "Base pay" line. When on, monthly and yearly salaries are split into Basic, HRA, fixed
 * allowances and the Special allowance on payslips and the Excel register. A daily wage stays one
 * amount. People can be given their own split on their Salary tab.
 */
export function SalaryStructureCard({ settings, readOnly }: SalaryStructureCardProps) {
  const stored = settings.salaryStructure ?? null;
  const [enabled, setEnabled] = useState(Boolean(stored?.enabled));
  const [draft, setDraft] = useState<StructureDraft>(() =>
    draftOf(stored ?? DEFAULT_SALARY_STRUCTURE),
  );
  const [error, setError] = useState<string | null>(null);
  const save = useUpdateHrSettingsMutation();

  useEffect(() => {
    setEnabled(Boolean(settings.salaryStructure?.enabled));
    setDraft(draftOf(settings.salaryStructure ?? DEFAULT_SALARY_STRUCTURE));
  }, [settings.salaryStructure]);

  const disabled = readOnly || save.isPending;
  const handleSave = () => {
    const structure = structureOf(draft, enabled);
    const problem = enabled ? structureError(structure) : null;
    setError(problem);
    if (problem) return;
    save.mutate(
      {
        // switched off: keep the last values so switching on again starts from them
        salaryStructure: enabled ? structure : { ...structureOf(draft), enabled: false },
        revision: settings.revision ?? null,
      },
      {
        onSuccess: () =>
          useNotify.success(enabled ? 'Salary split saved' : 'Salaries are paid as one amount'),
        onError: (err) => useNotify.error(err.message || 'Could not save the salary split'),
      },
    );
  };

  return (
    <Card>
      <CardBody>
        <Stack gap="md">
          <Stack gap="xs">
            <Text variant="heading4" as="h3">
              Salary structure
            </Text>
            <Text color="secondary">
              Show monthly and yearly salaries as Basic, HRA and allowances on payslips and the
              payroll Excel. The total pay does not change. Daily wages stay one amount.
            </Text>
          </Stack>
          <Switch
            label="Split salaries into Basic, HRA and allowances"
            checked={enabled}
            disabled={disabled}
            onChange={(e) => setEnabled(e.target.checked)}
          />
          {enabled ? (
            <SalaryStructureFields
              idPrefix="hr-structure"
              value={draft}
              onChange={setDraft}
              disabled={disabled}
              previewMonthly={EXAMPLE_MONTHLY}
              previewLabel="For a salary of ₹20,000 a month"
            />
          ) : (
            <Text variant="caption" color="muted">
              Off: payslips show the month&apos;s pay as one amount. Anyone given their own split on
              their Salary tab is still split.
            </Text>
          )}
          {error ? (
            <Text color="danger" role="alert">
              {error}
            </Text>
          ) : null}
          {readOnly ? null : (
            <Inline gap="sm" justify="end">
              <Button type="button" variant="solid" loading={save.isPending} onClick={handleSave}>
                Save salary structure
              </Button>
            </Inline>
          )}
        </Stack>
      </CardBody>
    </Card>
  );
}
