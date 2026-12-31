/** @vitest-environment jsdom */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router';
import { MenuSellPage } from './MenuSellPage';

vi.mock('@inventory-platform/product', () => ({
  ScanSellPage: () => 'Plain Sell',
  tableSellHref: (t: { tableId: string }, bill?: string) =>
    `/dashboard/cafe-orders?tableId=${t.tableId}${bill ? `&purchaseId=${bill}` : ''}`,
}));

function Where() {
  const location = useLocation();
  return <output data-testid="where">{location.pathname + location.search}</output>;
}
function open(at: string) {
  render(
    <MemoryRouter initialEntries={[at]}>
      {/* The page under test only when the address is Sell, as the app's routes have it. */}
      <Shown />
      <Where />
    </MemoryRouter>,
  );
}
function Shown() {
  return useLocation().pathname === '/dashboard/menu-sell' ? <MenuSellPage /> : null;
}
const where = () => screen.getByTestId('where').textContent;

afterEach(cleanup);

describe('MenuSellPage', () => {
  it('is plain Sell without a table (cafe-dine-in-ux E8)', () => {
    open('/dashboard/menu-sell');
    expect(screen.getByText('Plain Sell')).toBeTruthy();
    expect(where()).toBe('/dashboard/menu-sell');
  });

  it('keeps plain Sell for an address with a bill but no table', () => {
    open('/dashboard/menu-sell?purchaseId=p1');
    expect(screen.getByText('Plain Sell')).toBeTruthy();
  });

  it("sends an old link to a table's Sell to the board with the order panel open (E4)", () => {
    open('/dashboard/menu-sell?tableId=t1&table=T1&multi=1');
    expect(where()).toBe('/dashboard/cafe-orders?tableId=t1');
    expect(screen.queryByText('Plain Sell')).toBeNull();
  });

  it('keeps the bill of the old link', () => {
    open('/dashboard/menu-sell?tableId=t1&table=T1&purchaseId=p1');
    expect(where()).toBe('/dashboard/cafe-orders?tableId=t1&purchaseId=p1');
  });
});
