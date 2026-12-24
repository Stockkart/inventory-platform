import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import type { CheckoutItemResponse } from '@inventory-platform/product/types';
import { SaleLineItemsTable } from './SaleLineItems';

const dish = {
  name: 'Butter Chicken',
  quantity: 1,
  maximumRetailPrice: 300,
  priceToRetail: 300,
  totalAmount: 315,
} as CheckoutItemResponse;

afterEach(cleanup);

describe('SaleLineItemsTable extras', () => {
  it('lists the extras of a dish under its name', () => {
    render(
      <SaleLineItemsTable
        items={[{ ...dish, extras: [{ name: 'Extra butter' }, { name: 'Extra egg' }] }]}
      />,
    );
    const extras = screen.getByText('Extra butter, Extra egg');
    expect(extras.closest('td')?.textContent).toContain('Butter Chicken');
  });

  it('shows the name alone when there are none', () => {
    render(<SaleLineItemsTable items={[{ ...dish, extras: null }]} />);
    expect(screen.getByText('Butter Chicken').closest('td')?.textContent).toBe('Butter Chicken');
  });
});
