import type { Meta, StoryObj } from '@storybook/react';
import { StickyActionBar } from './StickyActionBar';
import { Button } from '../primitives';

const VIEWPORTS = {
  phone: { name: 'Phone 375', styles: { width: '375px', height: '667px' } },
  tablet: { name: 'Tablet 768', styles: { width: '768px', height: '1024px' } },
  laptop: { name: 'Laptop 1280', styles: { width: '1280px', height: '800px' } },
};

const meta: Meta<typeof StickyActionBar> = {
  title: 'Patterns/StickyActionBar',
  component: StickyActionBar,
  tags: ['autodocs'],
  parameters: {
    layout: 'fullscreen',
    docs: {
      description: {
        component:
          'Inline on a laptop with a mouse; pinned to the bottom of the page scroll container under 1024px or on touch. Must be a direct child of that scroll container.',
      },
    },
  },
};
export default meta;
type Story = StoryObj<typeof StickyActionBar>;

function Page() {
  return (
    <div style={{ height: '100vh', overflowY: 'auto' }}>
      <div style={{ height: '150vh', padding: 16 }}>Long page content</div>
      <StickyActionBar>
        <Button variant="outline">Cancel</Button>
        <Button variant="solid">Save</Button>
      </StickyActionBar>
    </div>
  );
}

export const Phone375: Story = {
  render: () => <Page />,
  parameters: { viewport: { options: VIEWPORTS } },
  globals: { viewport: { value: 'phone' } },
};

export const Tablet768: Story = {
  render: () => <Page />,
  parameters: { viewport: { options: VIEWPORTS } },
  globals: { viewport: { value: 'tablet' } },
};

export const Laptop1280: Story = {
  render: () => <Page />,
  parameters: { viewport: { options: VIEWPORTS } },
  globals: { viewport: { value: 'laptop' } },
};
