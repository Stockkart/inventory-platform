import { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Box,
  Card,
  CardBody,
  CenteredLoader,
  FormField,
  Input,
  Select,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeaderCell,
  TableRow,
  Text,
  chartChrome,
  cn,
} from '@inventory-platform/ui-kit';
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { ProductSuggestion } from '@inventory-platform/product/types';
import { useProductAnalyticsQuery } from '../queries/hooks';
import { DonutBreakdown } from './DonutBreakdown';
import { ProductPicker } from './ProductPicker';

const TIME_SERIES_OPTIONS = [
  { value: 'day', label: 'Day' },
  { value: 'week', label: 'Week' },
  { value: 'month', label: 'Month' },
] as const;

const SEGMENT_LABELS = {
  REPEAT: 'Repeat customers',
  ONE_TIME: 'One-time customers',
  WALK_IN: 'Walk-in bills',
} as const;

const formatInr = (value: number) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(value);

/** datetime-local wants the local wall-clock time; toISOString() would show UTC and shift the range. */
function toLocalInput(iso: string): string {
  if (!iso) return '';
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours(),
  )}:${pad(d.getMinutes())}`;
}

function MetricCard({ label, value, hint }: { label: string; value: string; hint: string }) {
  return (
    <Box className={chartChrome.metricCard}>
      <Text as="p" className={chartChrome.metricLabel}>
        {label}
      </Text>
      <Text as="p" className={chartChrome.metricValue}>
        {value}
      </Text>
      <Text as="p" className={chartChrome.metricHint}>
        {hint}
      </Text>
    </Box>
  );
}

export function ProductAnalytics() {
  const [filters, setFilters] = useState<{
    startDate: string;
    endDate: string;
    timeSeries: 'day' | 'week' | 'month';
  }>({ startDate: '', endDate: '', timeSeries: 'day' });
  const [product, setProduct] = useState<ProductSuggestion | null>(null);

  useEffect(() => {
    const end = new Date();
    end.setHours(23, 59, 59, 999);
    const start = new Date();
    start.setDate(start.getDate() - 30);
    start.setHours(0, 0, 0, 0);
    setFilters((prev) => ({
      ...prev,
      startDate: prev.startDate || start.toISOString(),
      endDate: prev.endDate || end.toISOString(),
    }));
  }, []);

  const params = useMemo(() => ({ ...filters, productId: product?.id }), [filters, product]);
  const { data, isLoading, isError, error: queryError } = useProductAnalyticsQuery(params);
  const error = isError
    ? queryError instanceof Error
      ? queryError.message
      : 'Failed to fetch product analytics'
    : null;

  return (
    <Stack gap="md">
      <Box className={cn(chartChrome.filterCard, chartChrome.filterCardOpen)}>
        <Box className={chartChrome.filterBody}>
          <Box className={chartChrome.filterGrid}>
            <FormField label="Start Date" htmlFor="productStartDate">
              <Input
                id="productStartDate"
                type="datetime-local"
                value={toLocalInput(filters.startDate)}
                onChange={(e) =>
                  setFilters((p) => ({
                    ...p,
                    startDate: e.target.value ? new Date(e.target.value).toISOString() : '',
                  }))
                }
              />
            </FormField>
            <FormField label="End Date" htmlFor="productEndDate">
              <Input
                id="productEndDate"
                type="datetime-local"
                value={toLocalInput(filters.endDate)}
                onChange={(e) => {
                  if (!e.target.value) {
                    setFilters((p) => ({ ...p, endDate: '' }));
                    return;
                  }
                  const date = new Date(e.target.value);
                  date.setHours(23, 59, 59, 999);
                  setFilters((p) => ({ ...p, endDate: date.toISOString() }));
                }}
              />
            </FormField>
            <FormField label="Trend by" htmlFor="productTimeSeries">
              <Select
                id="productTimeSeries"
                value={filters.timeSeries}
                onChange={(e) =>
                  setFilters((p) => ({
                    ...p,
                    timeSeries: e.target.value as 'day' | 'week' | 'month',
                  }))
                }
                options={[...TIME_SERIES_OPTIONS]}
              />
            </FormField>
            <FormField label="Product" htmlFor="productPicker">
              <ProductPicker selected={product} onSelect={setProduct} />
            </FormField>
          </Box>
        </Box>
      </Box>

      {error ? <Alert variant="danger">{error}</Alert> : null}
      {isLoading ? <CenteredLoader label="Loading product analytics…" size="md" /> : null}

      {data ? (
        <>
          <Box className={chartChrome.metricGrid}>
            <MetricCard
              label="Units Sold"
              value={String(data.summary.quantitySold)}
              hint={data.productName ?? 'All products'}
            />
            <MetricCard
              label="Revenue"
              value={formatInr(data.summary.revenue)}
              hint="From these sales"
            />
            <MetricCard
              label="Bills"
              value={String(data.summary.numberOfBills)}
              hint={product ? 'Bills with this product' : 'Bills in period'}
            />
            <MetricCard
              label="Average Price"
              value={formatInr(data.summary.averagePrice)}
              hint="Per unit"
            />
            {data.summary.uniqueCustomers != null ? (
              <>
                <MetricCard
                  label="Customers"
                  value={String(data.summary.uniqueCustomers)}
                  hint="Bought this product"
                />
                <MetricCard
                  label="Purchase Frequency"
                  value={(data.summary.purchaseFrequency ?? 0).toFixed(2)}
                  hint="Times bought per customer"
                />
                <MetricCard
                  label="Repeat Customers"
                  value={String(data.summary.repeatCustomers ?? 0)}
                  hint="Bought 2+ times"
                />
                <MetricCard
                  label="Walk-in Bills"
                  value={String(data.summary.walkInBills ?? 0)}
                  hint="No customer on bill"
                />
              </>
            ) : null}
          </Box>

          {data.products ? (
            <Card className={chartChrome.card}>
              <CardBody>
                <DonutBreakdown
                  title="Revenue by Product"
                  slices={data.products.map((p) => ({ name: p.name, value: p.revenue }))}
                  formatValue={formatInr}
                  centreValue={formatInr(data.summary.revenue)}
                  centreLabel="Revenue"
                />
              </CardBody>
            </Card>
          ) : null}

          {data.buyerSplit ? (
            <Card className={chartChrome.card}>
              <CardBody>
                <DonutBreakdown
                  title="Who buys it"
                  slices={data.buyerSplit.map((s) => ({
                    name: SEGMENT_LABELS[s.segment],
                    value: s.count,
                  }))}
                  formatValue={(v) => String(v)}
                  centreValue={String(data.summary.uniqueCustomers ?? 0)}
                  centreLabel="Customers"
                />
              </CardBody>
            </Card>
          ) : null}

          {data.timeSeries && data.timeSeries.length > 0 ? (
            <Card className={chartChrome.card}>
              <CardBody>
                <Stack gap="sm" className={chartChrome.frame}>
                  <Text variant="heading4" weight="semibold" className={chartChrome.chartToolbar}>
                    Units and revenue over time
                  </Text>
                  <Box className={chartChrome.plot}>
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart
                        data={data.timeSeries}
                        margin={{ top: 10, right: 24, left: 4, bottom: 8 }}
                      >
                        <CartesianGrid
                          strokeDasharray="3 3"
                          stroke="var(--sk-color-border-default)"
                          vertical={false}
                        />
                        <XAxis
                          dataKey="period"
                          tick={{ fontSize: 11, fill: 'var(--sk-color-text-muted)' }}
                          tickLine={false}
                          axisLine={{ stroke: 'var(--sk-color-border-default)' }}
                        />
                        <YAxis
                          yAxisId="left"
                          tick={{ fontSize: 11, fill: 'var(--sk-color-text-muted)' }}
                          tickLine={false}
                          axisLine={false}
                        />
                        <YAxis
                          yAxisId="right"
                          orientation="right"
                          tick={{ fontSize: 11, fill: 'var(--sk-color-text-muted)' }}
                          tickLine={false}
                          axisLine={false}
                        />
                        <Tooltip
                          formatter={(value: number | undefined, name: string | undefined) =>
                            value === undefined ? '' : name === 'Revenue' ? formatInr(value) : value
                          }
                          contentStyle={{
                            backgroundColor: 'var(--sk-color-bg-elevated)',
                            border: '1px solid var(--sk-color-border-default)',
                            borderRadius: '10px',
                            padding: '10px 12px',
                            boxShadow: 'var(--sk-shadow-md)',
                          }}
                        />
                        <Legend wrapperStyle={{ paddingTop: '12px' }} />
                        <Line
                          yAxisId="left"
                          type="monotone"
                          dataKey="quantity"
                          name="Units"
                          stroke="var(--sk-color-highlight)"
                          strokeWidth={2.5}
                          dot={{ r: 3.5, strokeWidth: 0 }}
                          isAnimationActive={false}
                        />
                        <Line
                          yAxisId="right"
                          type="monotone"
                          dataKey="revenue"
                          name="Revenue"
                          stroke="var(--sk-color-category-5)"
                          strokeWidth={2.5}
                          dot={{ r: 3.5, strokeWidth: 0 }}
                          isAnimationActive={false}
                        />
                      </LineChart>
                    </ResponsiveContainer>
                  </Box>
                </Stack>
              </CardBody>
            </Card>
          ) : null}

          {data.buyers ? (
            <Card className={chartChrome.card}>
              <CardBody>
                <Text variant="heading4" weight="semibold">
                  Customers who bought {data.productName ?? 'this product'}
                </Text>
                {data.buyers.length === 0 ? (
                  <Text className={chartChrome.emptyHint}>
                    No named customers bought it in this period
                  </Text>
                ) : (
                  <Table>
                    <TableHead>
                      <TableRow>
                        <TableHeaderCell>Customer</TableHeaderCell>
                        <TableHeaderCell>Times bought</TableHeaderCell>
                        <TableHeaderCell>Units</TableHeaderCell>
                        <TableHeaderCell>Spent</TableHeaderCell>
                        <TableHeaderCell>Last bought</TableHeaderCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {data.buyers.map((b) => (
                        <TableRow key={b.customerId ?? b.customerName}>
                          <TableCell>{b.customerName}</TableCell>
                          <TableCell>{b.timesBought}</TableCell>
                          <TableCell>{b.quantity}</TableCell>
                          <TableCell>{formatInr(b.amountSpent)}</TableCell>
                          <TableCell>
                            {b.lastBoughtAt
                              ? new Date(b.lastBoughtAt).toLocaleDateString('en-IN')
                              : '—'}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </CardBody>
            </Card>
          ) : null}
        </>
      ) : null}
    </Stack>
  );
}
