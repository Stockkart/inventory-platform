import { useState } from 'react';
import { Box, Checkbox, Stack, Text, chartChrome } from '@inventory-platform/ui-kit';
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

interface TopProduct {
  inventoryId: string;
  productName: string;
  lotId: string | null;
  companyName: string;
  totalQuantitySold: number;
  totalRevenue: number;
  numberOfSales: number;
}

interface TopProductsChartProps {
  data: TopProduct[];
}

export function TopProductsChart({ data }: TopProductsChartProps) {
  const [showRevenue, setShowRevenue] = useState(true);
  const [showQuantity, setShowQuantity] = useState(true);

  const chartData = (data ?? [])
    .slice(0, 10)
    .map((item) => ({
      name:
        item.productName.length > 15 ? item.productName.substring(0, 15) + '...' : item.productName,
      revenue: item.totalRevenue,
      quantity: item.totalQuantitySold,
      sales: item.numberOfSales,
    }))
    .sort((a, b) => b.revenue - a.revenue);

  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(value);
  };

  return (
    <Stack gap="sm" className={chartChrome.frame}>
      <Box className={chartChrome.chartToolbar}>
        <Text as="h3" className={chartChrome.chartTitle}>
          Top Products by Revenue
        </Text>
        <Box className={chartChrome.chartLegendRow}>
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
        </Box>
      </Box>
      <Box className={chartChrome.plot}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={chartData} margin={{ top: 10, right: 24, left: 4, bottom: 48 }}>
            <CartesianGrid
              strokeDasharray="3 3"
              stroke="var(--sk-color-border-default)"
              vertical={false}
            />
            <XAxis
              dataKey="name"
              angle={-35}
              textAnchor="end"
              height={58}
              tick={{ fontSize: 11, fill: 'var(--sk-color-text-muted)' }}
              stroke="var(--sk-color-border-strong)"
              tickLine={false}
              axisLine={{ stroke: 'var(--sk-color-border-default)' }}
            />
            {showRevenue ? (
              <YAxis
                yAxisId="left"
                stroke="var(--sk-color-border-strong)"
                tick={{ fontSize: 11, fill: 'var(--sk-color-text-muted)' }}
                tickLine={false}
                axisLine={false}
              />
            ) : null}
            {showQuantity ? (
              <YAxis
                yAxisId="right"
                orientation="right"
                stroke="var(--sk-color-border-strong)"
                tick={{ fontSize: 11, fill: 'var(--sk-color-text-muted)' }}
                tickLine={false}
                axisLine={false}
              />
            ) : null}
            <Tooltip
              formatter={(value: number | undefined, name: string | undefined) => {
                if (value === undefined) return '';
                if (name === 'revenue') {
                  return formatCurrency(value);
                }
                return value;
              }}
              contentStyle={{
                backgroundColor: 'var(--sk-color-bg-elevated)',
                border: '1px solid var(--sk-color-border-default)',
                borderRadius: '10px',
                padding: '10px 12px',
                boxShadow: 'var(--sk-shadow-md)',
              }}
            />
            <Legend wrapperStyle={{ paddingTop: '12px' }} />
            {showRevenue ? (
              <Bar
                yAxisId="left"
                dataKey="revenue"
                fill="var(--sk-color-highlight)"
                name="Revenue"
                radius={[6, 6, 0, 0]}
                maxBarSize={36}
              />
            ) : null}
            {showQuantity ? (
              <Bar
                yAxisId="right"
                dataKey="quantity"
                fill="var(--sk-color-highlight-alt)"
                name="Quantity Sold"
                radius={[6, 6, 0, 0]}
                maxBarSize={36}
              />
            ) : null}
          </BarChart>
        </ResponsiveContainer>
      </Box>
    </Stack>
  );
}
