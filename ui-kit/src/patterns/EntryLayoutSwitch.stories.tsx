import type { Meta, StoryObj } from '@storybook/react';
import { EntryLayoutSwitch } from './EntryLayoutSwitch';
import { Table, TableBody, TableCell, TableHead, TableHeaderCell, TableRow } from '../data-display';

const VIEWPORTS = {
  phone: { name: 'Phone 375', styles: { width: '375px', height: '667px' } },
  tablet: { name: 'Tablet 768', styles: { width: '768px', height: '1024px' } },
  laptop: { name: 'Laptop 1280', styles: { width: '1280px', height: '800px' } },
};

const meta: Meta<typeof EntryLayoutSwitch> = {
  title: 'Patterns/EntryLayoutSwitch',
  component: EntryLayoutSwitch,
  tags: ['autodocs'],
  parameters: {
    layout: 'fullscreen',
    docs: {
      description: {
        component:
          'Grid/Cards choice for entry screens, saved per device. Shown below 1024px or on touch; hidden on a laptop with a mouse until a choice has been saved. Pair with `<Table cards="entry">`.',
      },
    },
  },
};
export default meta;
type Story = StoryObj<typeof EntryLayoutSwitch>;

function Demo() {
  return (
    <div style={{ padding: 16 }}>
      <EntryLayoutSwitch />
      <Table cards="entry">
        <TableHead>
          <TableRow>
            <TableHeaderCell>Item</TableHeaderCell>
            <TableHeaderCell>Qty</TableHeaderCell>
          </TableRow>
        </TableHead>
        <TableBody>
          <TableRow>
            <TableCell label="Item">Paracetamol 500</TableCell>
            <TableCell label="Qty">10</TableCell>
          </TableRow>
          <TableRow>
            <TableCell label="Item">Cough syrup</TableCell>
            <TableCell label="Qty">2</TableCell>
          </TableRow>
        </TableBody>
      </Table>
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
