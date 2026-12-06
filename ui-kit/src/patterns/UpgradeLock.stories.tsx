import type { Meta, StoryObj } from '@storybook/react';
import { Button } from '../forms';
import { PremiumCrown, UpgradeLock } from './UpgradeLock';

const meta: Meta<typeof UpgradeLock> = {
  title: 'Patterns/UpgradeLock',
  component: UpgradeLock,
  tags: ['autodocs'],
  parameters: {
    docs: {
      description: {
        component:
          'Shown in place of a dashboard screen the shop’s plan does not include. The caller passes the upgrade button. `PremiumCrown` is the same crown at nav-label size.',
      },
    },
  },
  args: {
    featureName: 'Accounting (journal, ledgers, reports)',
    action: <Button variant="solid">Upgrade plan</Button>,
  },
};

export default meta;
type Story = StoryObj<typeof UpgradeLock>;

export const Default: Story = {};

export const NavCrown: Story = {
  render: () => <PremiumCrown label="Upgrade to unlock" />,
};
