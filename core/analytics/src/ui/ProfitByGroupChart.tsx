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
interface ProfitGroupData {
  groupKey: string | null;
  totalQuantitySold: number;
  totalRevenue: number;
  totalCost: number;
  grossProfit: number;
  marginPercent: number;
  numberOfSales: number;
}

interface ProfitByGroupChartProps {
  data: ProfitGroupData[];
  groupBy: 'product' | 'lotId' | 'businessType';
}

export function ProfitByGroupChart({ data, groupBy }: ProfitByGroupChartProps) {
  const [showRevenue, setShowRevenue] = useState(true);
  const [showCost, setShowCost] = useState(true);
  const [showProfit, setShowProfit] = useState(true);

  const chartData = (data ?? [])
    .map((item) => ({
      name: item.groupKey || 'No Lot ID',
      revenue: item.totalRevenue,
      cost: item.totalCost,
      profit: item.grossProfit,
      margin: item.marginPercent,
      quantity: item.totalQuantitySold,
    }))
    .sort((a, b) => b.profit - a.profit)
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
        return 'Profit by Product';
      case 'lotId':
        return 'Profit by Lot ID';
      case 'businessType':
        return 'Profit by Business Type';
      default:
        return 'Profit by Group';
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
            label="Cost"
            checked={showCost}
            onChange={(e) => setShowCost(e.target.checked)}
          />
          <Checkbox
            label="Profit"
            checked={showProfit}
            onChange={(e) => setShowProfit(e.target.checked)}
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
            {(showRevenue || showCost || showProfit) && (
              <YAxis yAxisId="left" orientation="left" stroke="var(--sk-color-category-1)" />
            )}
            {showProfit && (
              <YAxis yAxisId="right" orientation="right" stroke="var(--sk-color-success)" />
            )}
            <Tooltip
              formatter={(value: number | undefined, name: string | undefined) => {
                if (value === undefined) return '';
                if (name === 'revenue' || name === 'cost' || name === 'profit') {
                  return formatCurrency(value);
                }
                if (name === 'margin') {
                  return `${value.toFixed(2)}%`;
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
            {showCost ? (
              <Bar yAxisId="left" dataKey="cost" fill="var(--sk-color-danger)" name="Cost" />
            ) : null}
            {showProfit ? (
              <Bar yAxisId="right" dataKey="profit" fill="var(--sk-color-success)" name="Profit" />
            ) : null}
          </BarChart>
        </ResponsiveContainer>
      </Box>
    </Stack>
  );
}
