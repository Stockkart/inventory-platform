import { formatMoney, useCustomerBalanceQuery } from '@inventory-platform/credit';
import { useCustomerBillsQuery } from '@inventory-platform/product';
import {
  Alert,
  Button,
  Card,
  CardBody,
  CenteredLoader,
  Grid,
  Inline,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeaderCell,
  TableRow,
  Text,
} from '@inventory-platform/ui-kit';
import type { TopCustomer } from '../model/types';
import { AnalyticsMetricCard } from './AnalyticsMetricCard';

const BILLS_PER_PAGE = 20;
const ITEMS_SHOWN = 3;

const BALANCE_LABEL = { DUE: 'Due', ADVANCE: 'Advance', CLEAR: 'Nothing due' } as const;

const billDate = new Intl.DateTimeFormat('en-IN', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'Asia/Kolkata',
});
/** yyyy-MM-dd in India, the day the bill search filters by. */
const isoDay = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' });

function toDay(iso: string): string | undefined {
  return iso ? isoDay.format(new Date(iso)) : undefined;
}

function itemNames(items: ReadonlyArray<{ name?: string | null }> | null | undefined): string {
  const names = (items ?? []).map((item) => item.name).filter(Boolean);
  const more = names.length - ITEMS_SHOWN;
  const shown = names.slice(0, ITEMS_SHOWN).join(', ');
  return more > 0 ? `${shown} +${more} more` : shown || '—';
}

interface CustomerRecordProps {
  customerId: string;
  /** The customer's totals; undefined when they have no bill in this shop. */
  totals: TopCustomer | undefined;
  /** ISO date-times of the page's filter. */
  startDate: string;
  endDate: string;
}

/** One customer's totals, open balance and bills in the picked dates. */
export function CustomerRecord({ customerId, totals, startDate, endDate }: CustomerRecordProps) {
  const { data: balance, isError: balanceFailed } = useCustomerBalanceQuery(customerId);
  const bills = useCustomerBillsQuery({
    customerId,
    from: toDay(startDate),
    to: toDay(endDate),
    limit: BILLS_PER_PAGE,
  });
  const rows = bills.data?.pages.flatMap((page) => page.purchases) ?? [];

  return (
    <Stack gap="md">
      <Grid columns={4} collapse gap="md">
        <AnalyticsMetricCard
          label="Bills"
          value={String(totals?.totalPurchases ?? 0)}
          period={`All time · ${totals?.purchaseCountInPeriod ?? 0} in these dates`}
        />
        <AnalyticsMetricCard
          label="Total Spent"
          value={`₹${formatMoney(totals?.totalRevenue ?? 0)}`}
          period="All time"
        />
        <AnalyticsMetricCard
          label="Avg Bill"
          value={`₹${formatMoney(totals?.averageOrderValue ?? 0)}`}
          period="All time"
        />
        {balance ? (
          <AnalyticsMetricCard
            label="Open Balance"
            value={`₹${formatMoney(balance.amount)}`}
            period={BALANCE_LABEL[balance.status]}
          />
        ) : null}
      </Grid>
      {balanceFailed ? (
        <Alert variant="warning">The open balance could not be loaded.</Alert>
      ) : null}

      <Card>
        <CardBody>
          <Stack gap="md">
            <Text as="h3" variant="heading3">
              Bills in these dates
            </Text>
            {bills.isPending ? <CenteredLoader label="Loading bills…" size="md" /> : null}
            {bills.isError ? <Alert variant="danger">The bills could not be loaded.</Alert> : null}
            {bills.data && rows.length === 0 ? (
              <Text color="secondary">No bills in these dates</Text>
            ) : null}
            {rows.length > 0 ? (
              <Table>
                <TableHead>
                  <TableRow>
                    <TableHeaderCell>Date</TableHeaderCell>
                    <TableHeaderCell>Invoice</TableHeaderCell>
                    <TableHeaderCell>Items</TableHeaderCell>
                    <TableHeaderCell>Total</TableHeaderCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {rows.map((bill) => (
                    <TableRow key={bill.purchaseId}>
                      <TableCell>{billDate.format(new Date(bill.soldAt))}</TableCell>
                      <TableCell>{bill.invoiceNo}</TableCell>
                      <TableCell>{itemNames(bill.items)}</TableCell>
                      <TableCell>₹{formatMoney(bill.grandTotal)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            ) : null}
            {bills.hasNextPage ? (
              <Inline justify="center" width="full">
                <Button
                  variant="outline"
                  disabled={bills.isFetchingNextPage}
                  onClick={() => void bills.fetchNextPage()}
                >
                  {bills.isFetchingNextPage ? 'Loading…' : 'Load more'}
                </Button>
              </Inline>
            ) : null}
          </Stack>
        </CardBody>
      </Card>
    </Stack>
  );
}
