import { DonutBreakdown } from './DonutBreakdown';

interface ProfitGroupData {
  groupKey: string | null;
  totalQuantitySold: number;
  totalRevenue: number;
  totalCost: number;
  grossProfit: number;
  marginPercent: number;
  numberOfSales: number;
}

interface ProfitByGroupPieChartProps {
  data: ProfitGroupData[];
  groupBy: 'product' | 'lotId' | 'businessType';
}

const TITLES = {
  product: 'Profit by Product',
  lotId: 'Profit by Lot ID',
  businessType: 'Profit by Business Type',
} as const;

/** The 8 biggest groups; the donut's legend carries the full names. */
const MAX_SLICES = 8;

const formatCurrency = (value: number) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(value);

export function ProfitByGroupPieChart({ data, groupBy }: ProfitByGroupPieChartProps) {
  const slices = (data ?? [])
    .map((item) => ({ name: item.groupKey || 'No Lot ID', value: item.grossProfit }))
    .sort((a, b) => b.value - a.value)
    .slice(0, MAX_SLICES);

  return (
    <DonutBreakdown
      title={`${TITLES[groupBy]} - Profit Distribution`}
      slices={slices}
      formatValue={formatCurrency}
    />
  );
}
