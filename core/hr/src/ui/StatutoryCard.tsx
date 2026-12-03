import { useEffect, useState } from 'react';
import {
  Button,
  Card,
  CardBody,
  Inline,
  SegmentedControl,
  Stack,
  Switch,
  Text,
} from '@inventory-platform/ui-kit';
import { useNotify } from '@inventory-platform/session';
import {
  PT_STATE_LABELS,
  PT_STATE_SLABS,
  type HrSettingsResponse,
  type ProfessionalTaxState,
} from '@inventory-platform/hr/types';
import { useUpdateHrSettingsMutation } from '../queries/hooks';

const STATE_OPTIONS = (Object.keys(PT_STATE_LABELS) as ProfessionalTaxState[]).map((value) => ({
  value,
  label: PT_STATE_LABELS[value],
}));

export interface StatutoryCardProps {
  settings: HrSettingsResponse;
  readOnly: boolean;
}

interface Draft {
  pf: boolean;
  esi: boolean;
  pt: boolean;
  state: ProfessionalTaxState | null;
}

function draftOf(settings: HrSettingsResponse): Draft {
  const s = settings.statutory;
  return {
    pf: Boolean(s?.pfEnabled),
    esi: Boolean(s?.esiEnabled),
    pt: Boolean(s?.ptEnabled),
    state: s?.ptState ?? null,
  };
}

/**
 * PF, ESI and professional tax switches (payroll statutory T1). Each is off until switched on;
 * the rates are built in with the dates they start, and people can be left out on their profile.
 */
export function StatutoryCard({ settings, readOnly }: StatutoryCardProps) {
  const [draft, setDraft] = useState<Draft>(() => draftOf(settings));
  const [error, setError] = useState<string | null>(null);
  const save = useUpdateHrSettingsMutation();

  useEffect(() => {
    setDraft(draftOf(settings));
  }, [settings]);

  const disabled = readOnly || save.isPending;

  const handleSave = () => {
    if (draft.pt && !draft.state) {
      setError('Choose the state for professional tax');
      return;
    }
    setError(null);
    save.mutate(
      {
        statutory: {
          pfEnabled: draft.pf,
          esiEnabled: draft.esi,
          ptEnabled: draft.pt,
          ptState: draft.state,
        },
        revision: settings.revision ?? null,
      },
      {
        onSuccess: () => useNotify.success('PF, ESI and professional tax saved'),
        onError: (err) => useNotify.error(err.message || 'Could not save PF, ESI and tax'),
      },
    );
  };

  return (
    <Card>
      <CardBody>
        <Stack gap="md">
          <Stack gap="xs">
            <Text variant="heading4" as="h3">
              PF, ESI and professional tax
            </Text>
            <Text color="secondary">
              Taken from pay on payslips and in the payroll Excel. Each is off until you switch it
              on. The rates are built in and the payroll uses the ones in force on each salary
              month&apos;s last day. Leave someone out on their profile.
            </Text>
          </Stack>

          <Stack gap="xs">
            <Switch
              label="Provident fund (PF)"
              checked={draft.pf}
              disabled={disabled}
              onChange={(e) => setDraft({ ...draft, pf: e.target.checked })}
            />
            <Text variant="caption" color="muted">
              12% from the employee and 12% from you, on Basic (never less than half of the
              month&apos;s pay) up to ₹25,000 a month: at most ₹3,000 each. Your 12% is 8.33% to the
              pension scheme and the rest to their PF account.
            </Text>
          </Stack>

          <Stack gap="xs">
            <Switch
              label="ESI"
              checked={draft.esi}
              disabled={disabled}
              onChange={(e) => setDraft({ ...draft, esi: e.target.checked })}
            />
            <Text variant="caption" color="muted">
              For people with a salary of up to ₹21,000 a month: 0.75% from the employee and 3.25%
              from you. Someone who gets a raise above it stays in ESI until the half-year ends (31
              March or 30 September).
            </Text>
          </Stack>

          <Stack gap="xs">
            <Switch
              label="Professional tax"
              checked={draft.pt}
              disabled={disabled}
              onChange={(e) => setDraft({ ...draft, pt: e.target.checked })}
            />
            {draft.pt ? (
              <Stack gap="xs">
                <SegmentedControl
                  aria-label="State for professional tax"
                  value={draft.state ?? ''}
                  options={STATE_OPTIONS}
                  onChange={(v) => setDraft({ ...draft, state: v as ProfessionalTaxState })}
                  disabled={disabled}
                />
                <Text variant="caption" color="muted">
                  {draft.state ? PT_STATE_SLABS[draft.state] : 'Choose your state.'} Another state
                  is not built in yet: add its tax as an Other deduction on the payroll.
                </Text>
              </Stack>
            ) : (
              <Text variant="caption" color="muted">
                Off: no professional tax is taken. Leave it off if your state has none.
              </Text>
            )}
          </Stack>

          <Text variant="caption" color="muted">
            A yearly CTC pays your share of PF and ESI out of the CTC. Deductions never take more
            than half of the month&apos;s pay; advance recovery waits for next month.
          </Text>
          {error ? (
            <Text color="danger" role="alert">
              {error}
            </Text>
          ) : null}
          {readOnly ? null : (
            <Inline gap="sm" justify="end">
              <Button type="button" variant="solid" loading={save.isPending} onClick={handleSave}>
                Save PF, ESI and tax
              </Button>
            </Inline>
          )}
        </Stack>
      </CardBody>
    </Card>
  );
}
