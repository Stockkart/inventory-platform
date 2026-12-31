import { describe, expect, it } from 'vitest';
import type { ShopAccess, ShopUiCapabilities } from '@inventory-platform/access';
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
  return groups.flatMap((group) => group.items.map((item) => item.path));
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
    const entries = groups
      .flatMap((group) => group.items)
      .filter((item) => item.path === '/dashboard/product-entry');

    expect(entries.map((item) => item.label)).toEqual(['Ingredient Registration']);
  });

  it('leaves the menu of a shop that sells products as it is', () => {
    expect(productPaths(null)).toEqual(BASE[0].items.map((item) => item.path));
  });
});

describe('selling screens of a menu-based shop', () => {
  const base: DashboardMenuGroup[] = [
    {
      ...BASE[0],
      items: [
        { path: '/dashboard/entry-estimates', label: 'Entry Estimate', icon: 'clipboard-list' },
        ...BASE[0].items.slice(0, -1),
        { path: '/dashboard/estimates', label: 'Sell Estimate', icon: 'receipt' },
        ...BASE[0].items.slice(-1),
      ],
    },
  ];
  const cafe = {
    sellSurface: 'MENU_LIST',
    navigation: [
      { path: '/dashboard/menu', label: 'Menu' },
      { path: '/dashboard/cafe-orders', label: 'Dine In' },
      { path: '/dashboard/menu-sell', label: 'Sell' },
    ],
  } as unknown as ShopUiCapabilities;
  const groups = () => getDashboardMenuGroupsWithCapabilities(base, 'OWNER', cafe);
  const paths = () => groups().flatMap((group) => group.items.map((item) => item.path));

  it('splits them into Sales, Menu and Stock sections', () => {
    expect(groups().map((group) => [group.label, group.items.map((item) => item.path)])).toEqual([
      ['Sales', ['/dashboard/cafe-orders', '/dashboard/menu-sell', '/dashboard/history']],
      ['Menu', ['/dashboard/menu']],
      ['Stock', ['/dashboard/product-entry', '/dashboard/stock-corrections', '/dashboard/restock']],
    ]);
  });

  it('has no estimate screens', () => {
    expect(paths()).not.toContain('/dashboard/estimates');
    expect(paths()).not.toContain('/dashboard/entry-estimates');
  });
});

describe('menu of an HR-only shop', () => {
  const link = (path: string) => ({ path, label: path, icon: 'circle' as const });
  const base: DashboardMenuGroup[] = [
    {
      id: 'overview',
      label: 'Overview',
      icon: 'layout-dashboard',
      items: [link('/dashboard'), link('/dashboard/shops'), link('/dashboard/profile')],
    },
    ...BASE,
    { id: 'taxation', label: 'Taxation', icon: 'circle', items: [link('/dashboard/taxes')] },
    { id: 'team', label: 'Team', icon: 'users', items: [link('/dashboard/shop-users')] },
    {
      id: 'hr',
      label: 'HR',
      icon: 'users',
      items: [
        { ...link('/dashboard/hr/attendance'), requiresFeature: 'BIOMETRIC_ATTENDANCE' },
        link('/dashboard/hr/payroll'),
      ],
    },
    { id: 'plan-billing', label: 'Plan', icon: 'circle', items: [link('/dashboard/plan-status')] },
  ];
  const owner = {
    role: 'OWNER',
    canManageAccess: true,
    modules: { taxes: true, paymentPlan: true },
    team: { manageShopUsers: true },
    hr: { permissions: ['VIEW_ATTENDANCE'], employeeId: null },
  } as unknown as ShopAccess;
  const skuScan = { sellSurface: 'SKU_SCAN', navigation: [] } as unknown as ShopUiCapabilities;
  const menu = (hrShop?: boolean) =>
    getDashboardMenuGroupsWithCapabilities(base, 'OWNER', skuScan, owner, null, null, hrShop);
  const paths = (groups: DashboardMenuGroup[]) => groups.flatMap((g) => g.items.map((i) => i.path));

  it('has HR, Team, Shops, Profile and Plan & Billing, less what the login may not open', () => {
    expect(paths(menu(true))).toEqual([
      '/dashboard/shops',
      '/dashboard/profile',
      '/dashboard/shop-users',
      '/dashboard/access-control',
      '/dashboard/hr/attendance',
      '/dashboard/plan-status',
    ]);
  });

  it('leaves the menu of any other shop as it was', () => {
    expect(menu(false)).toEqual(menu());
    expect(paths(menu(false))).toEqual([
      '/dashboard',
      '/dashboard/shops',
      '/dashboard/profile',
      ...BASE[0].items.map((i) => i.path),
      '/dashboard/taxes',
      '/dashboard/shop-users',
      '/dashboard/access-control',
      '/dashboard/hr/attendance',
      '/dashboard/plan-status',
    ]);
  });
});
