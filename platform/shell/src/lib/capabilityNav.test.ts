import { describe, expect, it } from 'vitest';
import type { ShopUiCapabilities } from '@inventory-platform/access';
import type { DashboardMenuGroup } from '@inventory-platform/routing';
import { getDashboardMenuGroupsWithCapabilities } from './capabilityNav';

const BASE: DashboardMenuGroup[] = [
  {
    id: 'products',
    label: 'Products & Sales',
    icon: 'package',
    items: [
      { path: '/dashboard/product-entry', label: 'Product Entry', icon: 'package' },
      { path: '/dashboard/product-search', label: 'Product Search', icon: 'search' },
      { path: '/dashboard/stock-corrections', label: 'Stock corrections', icon: 'wrench' },
      { path: '/dashboard/restock', label: 'Restock', icon: 'shopping-cart' },
      { path: '/dashboard/scan-sell', label: 'Scan and Sell', icon: 'smartphone' },
      { path: '/dashboard/history', label: 'History', icon: 'scroll-text' },
    ],
  },
];

/** A cafe: the backend names the screens its vertical turns on. */
const CAFE = {
  sellSurface: 'MENU_LIST',
  navigation: [
    { path: '/dashboard/product-entry', label: 'Ingredient Registration' },
    { path: '/dashboard/menu', label: 'Menu' },
    { path: '/dashboard/menu-sell', label: 'Sell' },
  ],
} as unknown as ShopUiCapabilities;

function productPaths(capabilities: ShopUiCapabilities | null): string[] {
  const groups = getDashboardMenuGroupsWithCapabilities(BASE, 'OWNER', capabilities);
  return groups.find((group) => group.id === 'products')?.items.map((item) => item.path) ?? [];
}

describe('product menu of a menu-based shop', () => {
  it('keeps Restock: a cafe restocks what it sells straight from stock', () => {
    expect(productPaths(CAFE)).toContain('/dashboard/restock');
  });

  it('still drops the screens that only make sense when selling by barcode', () => {
    const paths = productPaths(CAFE);

    expect(paths).not.toContain('/dashboard/scan-sell');
    expect(paths).not.toContain('/dashboard/product-search');
    expect(paths).toContain('/dashboard/menu-sell');
    expect(paths).toContain('/dashboard/stock-corrections');
  });

  it('lists a screen the vertical relabels once, under its new name', () => {
    const groups = getDashboardMenuGroupsWithCapabilities(BASE, 'OWNER', CAFE);
    const entries = groups[0].items.filter((item) => item.path === '/dashboard/product-entry');

    expect(entries.map((item) => item.label)).toEqual(['Ingredient Registration']);
  });

  it('leaves the menu of a shop that sells products as it is', () => {
    expect(productPaths(null)).toEqual(BASE[0].items.map((item) => item.path));
  });
});
