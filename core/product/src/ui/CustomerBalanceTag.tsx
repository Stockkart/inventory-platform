import { useState } from 'react';
import { useNavigate } from 'react-router';
import { formatMoney, useCustomerBalanceQuery } from '@inventory-platform/credit';
import { useAuthStore, useShopAccessStore } from '@inventory-platform/session';
import { canAccessDashboardPath } from '@inventory-platform/shell';
import {
  Alert,
  Badge,
  Box,
  Button,
  CenteredLoader,
  Inline,
  Modal,
  Stack,
  Text,
  type BadgeProps,
} from '@inventory-platform/ui-kit';
import { useCustomerBillsQuery } from '../queries/customerBills.queries';

/** Bills listed in the modal; the rest are in Customer Analytics. */
const RECENT_BILLS = 3;

const billDate = new Intl.DateTimeFormat('en-IN', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'Asia/Kolkata',
});

export interface CustomerBalanceTagProps {
  customerId: string;
  customerName: string;
  /** Cafe: the modal also lists the last bills, and the tag shows even when nothing is due. */
  showPurchases: boolean;
  /**
   * Sell on a cafe table (cafe-dine-in-ux C6): earlier credit reads "Old balance", in a neutral
   * colour, so it is not taken for this bill's amount.
   */
  oldBalance?: boolean;
}

/** A customer's old open balance, on Sell and on cafe Dine In orders; opens the details on click. */
export function CustomerBalanceTag({
  customerId,
  customerName,
  showPurchases,
  oldBalance = false,
}: CustomerBalanceTagProps) {
  const [open, setOpen] = useState(false);
  const { data: balance, isPending, isError, refetch } = useCustomerBalanceQuery(customerId);

  if (isPending) return null;

  let label: string;
  let variant: BadgeProps['variant'];
  if (isError) {
    label = 'Balance not loaded';
    variant = 'warning';
  } else if (balance?.status === 'DUE') {
    label = `${oldBalance ? 'Old balance' : 'Due'} ₹${formatMoney(balance.amount)}`;
    variant = oldBalance ? 'neutral' : 'danger';
  } else if (balance?.status === 'ADVANCE') {
    label = `Advance ₹${formatMoney(balance.amount)}`;
    variant = 'success';
  } else if (showPurchases) {
    label = 'Past purchases';
    variant = 'info';
  } else {
    return null;
  }

  return (
    <>
      <Button type="button" variant="ghost" size="sm" onClick={() => setOpen(true)}>
        <Badge variant={variant}>{label}</Badge>
      </Button>
      <Modal open={open} onClose={() => setOpen(false)}>
        <Modal.Header title={customerName} />
        <Modal.Body>
          <Stack gap="lg">
            {isError ? (
              <Alert variant="warning">
                <Stack gap="sm">
                  <Text>The open balance could not be loaded.</Text>
                  <Button type="button" variant="outline" size="sm" onClick={() => void refetch()}>
                    Try again
                  </Button>
                </Stack>
              </Alert>
            ) : balance ? (
              <Inline justify="between" align="center" width="full">
                <Text color="secondary">
                  {balance.status === 'ADVANCE' ? 'Advance with you' : 'Open balance'}
                </Text>
                <Text variant="heading3">₹{formatMoney(balance.amount)}</Text>
              </Inline>
            ) : null}
            {showPurchases ? <RecentBills customerId={customerId} /> : null}
          </Stack>
        </Modal.Body>
      </Modal>
    </>
  );
}

interface RecentBillsProps {
  customerId: string;
}

function RecentBills({ customerId }: RecentBillsProps) {
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user);
  const canOpenAnalytics = useShopAccessStore((s) =>
    canAccessDashboardPath(
      '/dashboard/analytics',
      user?.shopId ? s.byShopId[user.shopId] : undefined,
      user?.role,
    ),
  );
  const { data, isPending, isError } = useCustomerBillsQuery({ customerId, limit: RECENT_BILLS });
  const bills = data?.pages[0]?.purchases ?? [];

  return (
    <Stack gap="sm">
      <Text weight="semibold">Last purchases</Text>
      {isPending ? <CenteredLoader label="Loading purchases…" /> : null}
      {isError ? <Alert variant="warning">Past purchases could not be loaded.</Alert> : null}
      {data && bills.length === 0 ? <Text color="secondary">No purchases yet</Text> : null}
      {bills.length > 0 ? (
        <Stack gap="sm" role="list" aria-label="Last purchases">
          {bills.map((bill) => (
            <Box role="listitem" key={bill.purchaseId}>
              <Inline justify="between" align="center" gap="sm" width="full">
                <Text>{billDate.format(new Date(bill.soldAt))}</Text>
                <Text color="secondary">{bill.invoiceNo}</Text>
                <Text weight="semibold">₹{formatMoney(bill.grandTotal)}</Text>
              </Inline>
            </Box>
          ))}
        </Stack>
      ) : null}
      {bills.length > 0 && canOpenAnalytics ? (
        <Button
          type="button"
          variant="outline"
          onClick={() =>
            navigate(
              `/dashboard/analytics?tab=customers&customerId=${encodeURIComponent(customerId)}`,
            )
          }
        >
          See more
        </Button>
      ) : null}
    </Stack>
  );
}
