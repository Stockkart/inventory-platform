import { useRef } from 'react';
import type { Meta, StoryObj } from '@storybook/react';
import { AnchoredPortal } from './AnchoredPortal';

const meta: Meta<typeof AnchoredPortal> = {
  title: 'Patterns/AnchoredPortal',
  component: AnchoredPortal,
  parameters: { layout: 'fullscreen' },
};
export default meta;
type Story = StoryObj<typeof AnchoredPortal>;

const VIEWPORTS = {
  phone: { name: 'Phone 375', styles: { width: '375px', height: '812px' } },
  tablet: { name: 'Tablet 768', styles: { width: '768px', height: '1024px' } },
  laptop: { name: 'Laptop 1280', styles: { width: '1280px', height: '800px' } },
};

/** The anchor sits at the right edge; below 1024px the wide panel shifts left to stay on screen. */
function Demo() {
  const anchorRef = useRef<HTMLDivElement>(null);
  return (
    <div style={{ padding: 16, display: 'flex', justifyContent: 'flex-end' }}>
      <div ref={anchorRef} style={{ width: 120, padding: 8, border: '1px solid currentColor' }}>
        Anchor
      </div>
      <AnchoredPortal anchorRef={anchorRef} open>
        <div style={{ width: 320, padding: 12, background: 'white', border: '1px solid gray' }}>
          Panel 320px wide
        </div>
      </AnchoredPortal>
    </div>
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
