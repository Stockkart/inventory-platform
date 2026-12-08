import { DonutBreakdown } from './DonutBreakdown';

interface GroupData {
  groupKey: string | null;
  totalQuantitySold: number;
  totalRevenue: number;
  numberOfSales: number;
}

interface SalesByGroupPieChartProps {
  data: GroupData[];
  groupBy: 'product' | 'lotId' | 'company';
  showRevenue: boolean;
}

const TITLES = {
  product: 'Sales by Product',
  lotId: 'Sales by Lot ID',
  company: 'Sales by Company',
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

export function SalesByGroupPieChart({ data, groupBy, showRevenue }: SalesByGroupPieChartProps) {
  const slices = (data ?? [])
    .map((item) => ({
      name: item.groupKey || 'No Lot ID',
      value: showRevenue ? item.totalRevenue : item.totalQuantitySold,
    }))
    .sort((a, b) => b.value - a.value)
    .slice(0, MAX_SLICES);

  return (
    <DonutBreakdown
      title={`${TITLES[groupBy]} - ${showRevenue ? 'Revenue' : 'Quantity'} Distribution`}
      slices={slices}
      formatValue={showRevenue ? formatCurrency : (v) => `${v} units`}
    />
  );
}
