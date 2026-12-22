import { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react';
import { SegmentedControl } from './SegmentedControl';

const meta: Meta<typeof SegmentedControl> = {
  title: 'Patterns/SegmentedControl',
  component: SegmentedControl,
  parameters: { layout: 'fullscreen' },
};
export default meta;
type Story = StoryObj<typeof SegmentedControl>;

const VIEWPORTS = {
  phone: { name: 'Phone 375', styles: { width: '375px', height: '812px' } },
  tablet: { name: 'Tablet 768', styles: { width: '768px', height: '1024px' } },
  laptop: { name: 'Laptop 1280', styles: { width: '1280px', height: '800px' } },
};

const OPTIONS = [
  { value: 'day', label: 'Day' },
  { value: 'week', label: 'Week' },
  { value: 'month', label: 'Month' },
] as const;

function Demo() {
  const [value, setValue] = useState<string>('week');
  return (
    <SegmentedControl value={value} onChange={setValue} options={OPTIONS} aria-label="Range" />
  );
}

export const Phone375: Story = {
  render: () => <Demo />,
  parameters: { viewport: { options: VIEWPORTS } },
  globals: { viewport: { value: 'phone' } },
};

export const Tablet768: Story = {
  render: () => <Demo />,
  parameters: { viewport: { options: VIEWPORTS } },
  globals: { viewport: { value: 'tablet' } },
};

export const Laptop1280: Story = {
  render: () => <Demo />,
  parameters: { viewport: { options: VIEWPORTS } },
  globals: { viewport: { value: 'laptop' } },
};
