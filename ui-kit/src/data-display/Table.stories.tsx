import type { Meta, StoryObj } from '@storybook/react';
import {
  Table,
  TableHead,
  TableBody,
  TableRow,
  TableHeaderCell,
  TableCell,
  TableEmptyRow,
  TableLoadingRow,
} from './Table';

const meta: Meta = {
  title: 'Data display/Table',
};

export default meta;

export const Basic: StoryObj = {
  render: () => (
    <Table>
      <TableHead>
        <TableRow>
          <TableHeaderCell>Name</TableHeaderCell>
          <TableHeaderCell>Phone</TableHeaderCell>
          <TableHeaderCell>Status</TableHeaderCell>
        </TableRow>
      </TableHead>
      <TableBody>
        <TableRow>
          <TableCell>Acme Pharma</TableCell>
          <TableCell>+91 98765 43210</TableCell>
          <TableCell>Active</TableCell>
        </TableRow>
        <TableRow>
          <TableCell>City Distributors</TableCell>
          <TableCell>+91 91234 56789</TableCell>
          <TableCell>Active</TableCell>
        </TableRow>
      </TableBody>
    </Table>
  ),
};

export const Loading: StoryObj = {
  render: () => (
    <Table>
      <TableHead>
        <TableRow>
          <TableHeaderCell>Name</TableHeaderCell>
          <TableHeaderCell>Phone</TableHeaderCell>
        </TableRow>
      </TableHead>
      <TableBody>
        <TableLoadingRow colSpan={2} label="Loading vendors…" />
      </TableBody>
    </Table>
  ),
};

export const Empty: StoryObj = {
  render: () => (
    <Table>
      <TableHead>
        <TableRow>
          <TableHeaderCell>Name</TableHeaderCell>
          <TableHeaderCell>Phone</TableHeaderCell>
        </TableRow>
      </TableHead>
      <TableBody>
        <TableEmptyRow colSpan={2} message="No vendors match your search." />
      </TableBody>
    </Table>
  ),
};

const VIEWPORTS = {
  phone: { name: 'Phone 375', styles: { width: '375px', height: '812px' } },
  tablet: { name: 'Tablet 768', styles: { width: '768px', height: '1024px' } },
  laptop: { name: 'Laptop 1280', styles: { width: '1280px', height: '800px' } },
};

function CardsTable() {
  return (
    <Table cards>
      <TableHead>
        <TableRow>
          <TableHeaderCell>Name</TableHeaderCell>
          <TableHeaderCell>Phone</TableHeaderCell>
          <TableHeaderCell>Status</TableHeaderCell>
        </TableRow>
      </TableHead>
      <TableBody>
        <TableRow>
          <TableCell label="Name">Acme Pharma</TableCell>
          <TableCell label="Phone">+91 98765 43210</TableCell>
          <TableCell label="Status">Active</TableCell>
        </TableRow>
        <TableRow>
          <TableCell label="Name">City Distributors</TableCell>
          <TableCell label="Phone">+91 91234 56789</TableCell>
          <TableCell label="Status">Active</TableCell>
        </TableRow>
      </TableBody>
    </Table>
  );
}

/** Under 768px each row is a card with its labels. */
export const Phone375: StoryObj = {
  render: () => <CardsTable />,
  parameters: { viewport: { options: VIEWPORTS } },
  globals: { viewport: { value: 'phone' } },
};

/** Tablet: a normal table that scrolls sideways with the first column pinned. */
export const Tablet768: StoryObj = {
  render: () => <CardsTable />,
  parameters: { viewport: { options: VIEWPORTS } },
  globals: { viewport: { value: 'tablet' } },
};

export const Laptop1280: StoryObj = {
  render: () => <CardsTable />,
  parameters: { viewport: { options: VIEWPORTS } },
  globals: { viewport: { value: 'laptop' } },
};
