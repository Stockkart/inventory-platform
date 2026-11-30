import { useState } from 'react';
import { Box, Checkbox, Inline, Stack, Text, chartChrome } from '@inventory-platform/ui-kit';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from 'recharts';
interface GroupData {
  groupKey: string | null;
  totalQuantitySold: number;
  totalRevenue: number;
  numberOfSales: number;
}

interface SalesByGroupChartProps {
  data: GroupData[];
  groupBy: 'product' | 'lotId' | 'company';
}

export function SalesByGroupChart({ data, groupBy }: SalesByGroupChartProps) {
  const [showRevenue, setShowRevenue] = useState(true);
  const [showQuantity, setShowQuantity] = useState(true);

  const chartData = (data ?? [])
    .map((item) => ({
      name: item.groupKey || 'No Lot ID',
      revenue: item.totalRevenue,
      quantity: item.totalQuantitySold,
      sales: item.numberOfSales,
    }))
    .sort((a, b) => b.revenue - a.revenue)
    .slice(0, 10);

  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(value);
  };

  const getTitle = () => {
    switch (groupBy) {
      case 'product':
        return 'Sales by Product';
      case 'lotId':
        return 'Sales by Lot ID';
      case 'company':
        return 'Sales by Company';
      default:
        return 'Sales by Group';
    }
  };

  return (
    <Stack gap="sm" className={chartChrome.frame}>
      <Inline align="center" justify="between" className={chartChrome.chartToolbar}>
        <Text variant="heading4" weight="semibold">
          {getTitle()}
        </Text>
        <Inline gap="md">
          <Checkbox
            label="Revenue"
            checked={showRevenue}
            onChange={(e) => setShowRevenue(e.target.checked)}
          />
          <Checkbox
            label="Quantity"
            checked={showQuantity}
            onChange={(e) => setShowQuantity(e.target.checked)}
          />
        </Inline>
      </Inline>
      <Box className={chartChrome.plot}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={chartData} margin={{ top: 10, right: 30, left: 10, bottom: 50 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="var(--sk-color-border-default)" />
            <XAxis
              dataKey="name"
              angle={-45}
              textAnchor="end"
              height={60}
              tick={{ fontSize: 11 }}
              stroke="var(--sk-color-text-muted)"
            />
            {showRevenue && (
              <YAxis yAxisId="left" orientation="left" stroke="var(--sk-color-category-1)" />
            )}
            {showQuantity && (
              <YAxis yAxisId="right" orientation="right" stroke="var(--sk-color-success)" />
            )}
            <Tooltip
              formatter={(value: number | undefined, name: string | undefined) => {
                if (value === undefined) return '';
                if (name === 'revenue') {
                  return formatCurrency(value);
                }
                return value;
              }}
              contentStyle={{
                backgroundColor: 'white',
                border: '1px solid var(--sk-color-border-default)',
                borderRadius: '6px',
                padding: '8px',
              }}
            />
            <Legend wrapperStyle={{ paddingTop: '10px' }} />
            {showRevenue ? (
              <Bar
                yAxisId="left"
                dataKey="revenue"
                fill="var(--sk-color-category-1)"
                name="Revenue"
              />
            ) : null}
            {showQuantity ? (
              <Bar
                yAxisId="right"
                dataKey="quantity"
                fill="var(--sk-color-success)"
                name="Quantity"
              />
            ) : null}
          </BarChart>
        </ResponsiveContainer>
      </Box>
    </Stack>
  );
}
