import { Alert, Box, PageHeader, Stack } from '@inventory-platform/ui-kit';
import { usePageGuide } from '@inventory-platform/routing';
import {
  JOIN_REQUESTS_GUIDE_ID,
  JOIN_REQUESTS_GUIDE_STEPS,
  JOIN_REQUESTS_MARKS,
} from '../lib/pageGuides';
import { useAuthStore } from '@inventory-platform/session';
import { JoinRequestList } from '../ui';

export function meta() {
  return [
    { title: 'Join Requests - StockKart' },
    { name: 'description', content: 'Manage join requests for your shop' },
  ];
}

export function JoinRequestsPage() {
  const { user } = useAuthStore();

  const shopId = user?.shopId;
  usePageGuide(
    shopId && user?.role !== 'CASHIER'
      ? { id: JOIN_REQUESTS_GUIDE_ID, steps: JOIN_REQUESTS_GUIDE_STEPS }
      : null,
  );

  if (!shopId) {
    return (
      <Stack gap="md" width="full" maxWidth="xl" mx="auto">
        <Alert variant="danger">You need to be part of a shop to manage join requests.</Alert>
      </Stack>
    );
  }

  if (user?.role === 'CASHIER') {
    return (
      <Stack gap="md" width="full" maxWidth="xl" mx="auto">
        <Alert variant="danger">You don&apos;t have permission to manage join requests.</Alert>
      </Stack>
    );
  }

  return (
    <Stack gap="md" width="full" maxWidth="xl" mx="auto">
      <PageHeader description="Review and manage requests from users who want to join your shop." />
      <Box data-guide={JOIN_REQUESTS_MARKS.list}>
        <JoinRequestList shopId={shopId} />
      </Box>
    </Stack>
  );
}
