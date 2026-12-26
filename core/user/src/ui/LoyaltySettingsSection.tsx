import { useNotify } from '@inventory-platform/session';
import {
  Alert,
  CenteredLoader,
  Stack,
  Switch,
  Text,
  surfaceChrome,
} from '@inventory-platform/ui-kit';
import { useLoyaltySettingsQuery, useUpdateLoyaltySettingsMutation } from '../queries/hooks';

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
    <Stack gap="md" className={surfaceChrome.profileCard}>
      <Text as="h2" className={surfaceChrome.profileSectionLabel}>
        Loyalty
      </Text>
      <Text color="secondary">
        When on, the cashier can join customers to your loyalty program on Sell. A customer joins
        with a code sent to their email.
      </Text>
      <Switch
        label="Loyalty program is on"
        checked={settings.data.enabled}
        disabled={update.isPending}
        onChange={(event) =>
          update.mutate(event.target.checked, {
            onError: (error) => useNotify.error(error.message),
          })
        }
      />
    </Stack>
  );
}
