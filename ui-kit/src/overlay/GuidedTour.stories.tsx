import { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react';
import { GuidedTour, type GuidedTourStep } from './GuidedTour';
import { Box, Inline, Stack, Text } from '../layout';
import { Button, Input } from '../forms';

const meta: Meta = {
  title: 'Overlay/GuidedTour',
  parameters: { layout: 'fullscreen' },
  tags: ['autodocs'],
};

export default meta;

const STEPS: GuidedTourStep[] = [
  {
    target: '[data-guide="demo.search"]',
    title: 'Scan or search',
    body: 'Scan a barcode, or type a product name and press Enter.',
  },
  {
    target: '[data-guide="demo.bill"]',
    title: 'The bill',
    body: 'Every item you add shows here. Change the quantity or the price on its line.',
  },
  {
    target: '[data-guide="demo.customer"]',
    title: 'Customer',
    body: 'Billing a regular customer? Pick them here.',
  },
  {
    target: '[data-guide="demo.missing"]',
    title: 'Not on this page',
    body: 'This step is left out because its part is not on the page.',
  },
  {
    target: '[data-guide="demo.pay"]',
    title: 'Take payment',
    body: 'When the bill is ready, press Process Payment.',
  },
  {
    target: '[data-guide="demo.keys"]',
    title: 'Keys for this page',
    body: 'These keys work on this page without the mouse.',
  },
];

function Demo() {
  const [open, setOpen] = useState(true);
  const [last, setLast] = useState('');

  return (
    <Box padding="lg" minHeight="screen">
      <Stack gap="lg">
        <Inline gap="md" align="center">
          <Button onClick={() => setOpen(true)}>Show me around</Button>
          <Text variant="caption" color="muted">
            {last ? `Last tour: ${last}` : 'Five of the six steps are on this page.'}
          </Text>
        </Inline>
        <Box data-guide="demo.search" maxWidth="sm">
          <Input id="demo-scan" placeholder="Search products..." />
        </Box>
        <Inline gap="lg" align="start" flexWrap>
          <Box data-guide="demo.bill" padding="lg" border rounded="lg" bg="elevated" flex="1">
            <Stack gap="sm">
              <Text weight="semibold">Bill</Text>
              <Text color="secondary">Dolo 650 × 2</Text>
              <Text color="secondary">Crocin Advance × 1</Text>
            </Stack>
          </Box>
          <Stack gap="md" padding="lg" border rounded="lg" bg="elevated">
            <Box data-guide="demo.customer">
              <Text weight="semibold">Customer</Text>
              <Text color="secondary">Walk-in</Text>
            </Box>
            <Box data-guide="demo.pay">
              <Button>Process Payment</Button>
            </Box>
          </Stack>
        </Inline>
        {/* Tall filler so the last step has to be scrolled into view. */}
        <Box minHeight="screen" />
        <Box data-guide="demo.keys" padding="sm" border rounded="md">
          <Text variant="caption">F2 New bill · F4 Customer · F8 Payment</Text>
        </Box>
      </Stack>

      <GuidedTour
        open={open}
        steps={STEPS}
        onFinish={() => {
          setLast('finished');
          setOpen(false);
        }}
        onSkip={() => {
          setLast('skipped');
          setOpen(false);
        }}
        returnFocusTo={() => document.getElementById('demo-scan')}
      />
    </Box>
  );
}

export const FiveSteps: StoryObj = {
  render: () => <Demo />,
};

export const Narrow: StoryObj = {
  render: () => <Demo />,
  parameters: { viewport: { defaultViewport: 'mobile1' } },
};
