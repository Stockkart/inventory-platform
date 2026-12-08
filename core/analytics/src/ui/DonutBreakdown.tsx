import { Box, Stack, Text, chartChrome } from '@inventory-platform/ui-kit';
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';

export type DonutSlice = { name: string; value: number };

interface DonutBreakdownProps {
  title: string;
  slices: DonutSlice[];
  formatValue: (value: number) => string;
  /** Text under the centre figure, e.g. "Revenue". */
  centreLabel?: string;
  /** Centre figure; the API sends it. Omit to leave the centre empty. */
  centreValue?: string;
}

/** Distinct, theme-aware colours: 6 categories + 2 accents, then muted for any further slice. */
const COLORS = [
  'var(--sk-color-category-1)',
  'var(--sk-color-highlight-alt)',
  'var(--sk-color-category-5)',
  'var(--sk-color-success)',
  'var(--sk-color-highlight)',
  'var(--sk-color-category-3)',
  'var(--sk-color-category-4)',
  'var(--sk-color-category-6)',
];
const OTHER_COLOR = 'var(--sk-color-text-muted)';

const RAW_ID = /^[0-9a-f]{24}$/i;

/** A raw database id means nothing to a shopkeeper; show its tail instead. */
export function readableSliceName(name: string): string {
  return RAW_ID.test(name) ? `Lot …${name.slice(-4)}` : name;
}

function colorOf(slice: DonutSlice, index: number): string {
  return slice.name.startsWith('Other (') ? OTHER_COLOR : COLORS[index % COLORS.length];
}

/** Donut with a legend list (name, amount, share) instead of labels drawn around the ring. */
export function DonutBreakdown({
  title,
  slices,
  formatValue,
  centreLabel,
  centreValue,
}: DonutBreakdownProps) {
  const shown = slices.filter((s) => s.value > 0);
  const total = shown.reduce((sum, s) => sum + s.value, 0);

  return (
    <Stack gap="sm" className={chartChrome.frame}>
      <Text variant="heading4" weight="semibold" className={chartChrome.chartToolbar}>
        {title}
      </Text>
      {shown.length === 0 ? (
        <Text className={chartChrome.emptyHint}>No data for this period</Text>
      ) : (
        <Box className={chartChrome.donutLayout}>
          <Box className={chartChrome.donutChart}>
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={shown}
                  dataKey="value"
                  nameKey="name"
                  innerRadius="62%"
                  outerRadius="95%"
                  paddingAngle={shown.length > 1 ? 1.5 : 0}
                  stroke="none"
                  isAnimationActive={false}
                >
                  {shown.map((slice, i) => (
                    <Cell key={slice.name} fill={colorOf(slice, i)} />
                  ))}
                </Pie>
                <Tooltip
                  formatter={(value: number | undefined) =>
                    value === undefined ? '' : formatValue(value)
                  }
                  contentStyle={{
                    backgroundColor: 'var(--sk-color-bg-elevated)',
                    border: '1px solid var(--sk-color-border-default)',
                    borderRadius: '10px',
                    padding: '8px 10px',
                    boxShadow: 'var(--sk-shadow-md)',
                  }}
                  itemStyle={{ color: 'var(--sk-color-text-primary)' }}
                />
              </PieChart>
            </ResponsiveContainer>
            {centreValue ? (
              <Box className={chartChrome.donutCentre}>
                <Text className={chartChrome.donutCentreValue}>{centreValue}</Text>
                {centreLabel ? (
                  <Text className={chartChrome.donutCentreLabel}>{centreLabel}</Text>
                ) : null}
              </Box>
            ) : null}
          </Box>
          <Box as="ul" className={chartChrome.donutLegend} aria-label={`${title} legend`}>
            {shown.map((slice, i) => (
              <Box as="li" key={slice.name} className={chartChrome.donutRow}>
                <Box
                  className={chartChrome.donutSwatch}
                  style={{ background: colorOf(slice, i) }}
                />
                <Text className={chartChrome.donutName} title={slice.name}>
                  {readableSliceName(slice.name)}
                </Text>
                <Text className={chartChrome.donutAmount}>{formatValue(slice.value)}</Text>
                <Text className={chartChrome.donutShare}>
                  {Math.round((slice.value / total) * 100)}%
                </Text>
              </Box>
            ))}
          </Box>
        </Box>
      )}
    </Stack>
  );
}
