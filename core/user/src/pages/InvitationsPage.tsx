import { useState } from 'react';
import { usePageGuide } from '@inventory-platform/routing';
import {
  INVITATIONS_GUIDE_ID,
  INVITATIONS_GUIDE_STEPS,
  INVITATIONS_MARKS,
} from '../lib/pageGuides';
import { Alert, Box, PageHeader, Stack } from '@inventory-platform/ui-kit';
import { useAuthStore } from '@inventory-platform/session';
import { InvitationList, InviteForm } from '../ui';

export function InvitationsPage() {
  const { user } = useAuthStore();
  const [refreshKey, setRefreshKey] = useState(0);

  const shopId = user?.shopId;
  usePageGuide(
    shopId && user?.role !== 'CASHIER'
      ? { id: INVITATIONS_GUIDE_ID, steps: INVITATIONS_GUIDE_STEPS }
      : null,
  );

  if (!shopId) {
    return (
      <Stack gap="md" width="full" maxWidth="xl" mx="auto">
        <Alert variant="danger">You need to be part of a shop to manage invitations.</Alert>
      </Stack>
    );
  }

  if (user?.role === 'CASHIER') {
    return (
      <Stack gap="md" width="full" maxWidth="xl" mx="auto">
        <Alert variant="danger">You don&apos;t have permission to manage invitations.</Alert>
      </Stack>
    );
  }

  return (
    <Stack gap="md" width="full" maxWidth="xl" mx="auto">
      <PageHeader description="Invite teammates to your shop and track pending or accepted invites." />

      <Box data-guide={INVITATIONS_MARKS.invite}>
        <InviteForm shopId={shopId} onInviteSent={() => setRefreshKey((prev) => prev + 1)} />
      </Box>

      <Box data-guide={INVITATIONS_MARKS.list}>
        <InvitationList key={refreshKey} shopId={shopId} />
      </Box>
    </Stack>
  );
}
