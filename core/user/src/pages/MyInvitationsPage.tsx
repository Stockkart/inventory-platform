import { useState } from 'react';
import { usePageGuide } from '@inventory-platform/routing';
import {
  MY_INVITATIONS_GUIDE_ID,
  MY_INVITATIONS_GUIDE_STEPS,
  MY_INVITATIONS_MARKS,
} from '../lib/pageGuides';
import { useNavigate } from 'react-router';
import { Box, PageHeader, Stack } from '@inventory-platform/ui-kit';
import { InvitationList } from '../ui';

export function MyInvitationsPage() {
  const navigate = useNavigate();
  const [refreshKey, setRefreshKey] = useState(0);

  usePageGuide({ id: MY_INVITATIONS_GUIDE_ID, steps: MY_INVITATIONS_GUIDE_STEPS });

  return (
    <Stack gap="md" width="full" maxWidth="xl" mx="auto">
      <PageHeader description="View and accept invitations to join shops." />

      <Box data-guide={MY_INVITATIONS_MARKS.list}>
        <InvitationList
          key={refreshKey}
          showMyInvitations
          showAcceptButton
          onInvitationChange={() => {
            setRefreshKey((prev) => prev + 1);
            setTimeout(() => {
              navigate('/dashboard');
            }, 1500);
          }}
        />
      </Box>
    </Stack>
  );
}
