import { describe, expect, it } from 'vitest';
import { readTableContext, tableCheckoutHref, tableSellHref } from './tableSell';

const table = { tableId: 't1', tableName: 'Garden & Bar 2', multiple: true };
const split = (href: string) => {
  const url = new URL(href, 'https://shop.test');
  return { path: url.pathname, params: url.searchParams };
};

describe('tableSell', () => {
  it('carries the table through the Sell address, whatever is in its name', () => {
    const { path, params } = split(tableSellHref(table));
    expect(path).toBe('/dashboard/menu-sell');
    expect(readTableContext(params)).toEqual(table);
    expect(params.has('purchaseId')).toBe(false);
  });

  it('carries the bill, on Sell and on checkout', () => {
    const one = { ...table, multiple: false };
    expect(split(tableSellHref(one, 'p 1')).params.get('purchaseId')).toBe('p 1');
    const { path, params } = split(tableCheckoutHref(one, 'p1'));
    expect(path).toBe('/dashboard/checkout');
    expect(params.get('purchaseId')).toBe('p1');
    expect(readTableContext(params)).toEqual(one);
  });

  it('is not a table address without a table id', () => {
    expect(readTableContext(new URLSearchParams('purchaseId=p1&table=T1'))).toBeNull();
  });
});
