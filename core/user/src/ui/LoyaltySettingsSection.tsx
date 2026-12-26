import { useState } from 'react';
import { useNotify } from '@inventory-platform/session';
import {
  Alert,
  Box,
  Button,
  CenteredLoader,
  FormField,
  Input,
  Stack,
  Switch,
  Text,
  cn,
  surfaceChrome,
} from '@inventory-platform/ui-kit';
import { useLoyaltySettingsQuery, useUpdateLoyaltySettingsMutation } from '../queries/hooks';
import type { LoyaltySettings, LoyaltySettingsUpdate } from '../model/loyalty.types';

export function LoyaltySettingsSection() {
  const settings = useLoyaltySettingsQuery();
  const update = useUpdateLoyaltySettingsMutation();

  if (settings.isPending) return <CenteredLoader />;
  if (settings.isError) return <Alert variant="danger">{settings.error.message}</Alert>;

  if (!settings.data.available) {
    return (
      <Alert variant="info">
        Loyalty is part of the CRM + Loyalty add-on and the Enterprise Plus plan.
      </Alert>
    );
  }

  return (
    <Box className={cn(surfaceChrome.profileCard, surfaceChrome.profileCardNarrow)}>
      <Box className={surfaceChrome.profileBody}>
        <Stack gap="md">
          <Text as="h2" className={surfaceChrome.profileSectionLabel}>
            Loyalty
          </Text>
          <Text color="secondary">
            When on, the cashier can join customers to your loyalty program on Sell. A customer
            joins with a code sent to their email.
          </Text>
          <Switch
            label="Loyalty program is on"
            checked={settings.data.enabled}
            disabled={update.isPending}
            onChange={(event) =>
              update.mutate(
                { enabled: event.target.checked },
                {
                  onError: (error) => useNotify.error(error.message),
                },
              )
            }
          />
          {settings.data.enabled ? <EarningRules saved={settings.data} /> : null}
        </Stack>
      </Box>
    </Box>
  );
}

const RULES = [
  { key: 'earnPoints', label: 'Points' },
  { key: 'earnPerAmount', label: 'For every (₹)' },
  { key: 'earnMinimumBill', label: 'Minimum bill (₹)' },
  { key: 'pointsExpiryDays', label: 'Expiry in days (0 for never)' },
  { key: 'maxEarningBillsPerDay', label: 'Earning bills per customer per day' },
] as const;

type RuleKey = (typeof RULES)[number]['key'];

function EarningRules({ saved }: { saved: LoyaltySettings }) {
  const update = useUpdateLoyaltySettingsMutation();
  const [typed, setTyped] = useState<Partial<Record<RuleKey, string>>>({});
  const value = (key: RuleKey) => typed[key] ?? String(saved[key] ?? '');

  const save = () => {
    const rules: LoyaltySettingsUpdate = { enabled: saved.enabled };
    for (const { key } of RULES) {
      const text = value(key).trim();
      if (text !== '') rules[key] = Number(text);
    }
    update.mutate(rules, {
      onSuccess: () => useNotify.success('Loyalty rules saved'),
      onError: (error) => useNotify.error(error.message),
    });
  };

  return (
    <Stack gap="sm">
      <Text color="secondary">
        Customers earn on what they pay for goods. Nothing is earned until points and amount are
        set.
      </Text>
      {RULES.map(({ key, label }) => (
        <FormField key={key} label={label} htmlFor={`loyalty-${key}`}>
          <Input
            id={`loyalty-${key}`}
            type="number"
            min={0}
            value={value(key)}
            onChange={(event) => setTyped({ ...typed, [key]: event.target.value })}
          />
        </FormField>
      ))}
      <Button disabled={update.isPending} onClick={save}>
        Save rules
      </Button>
    </Stack>
  );
}
