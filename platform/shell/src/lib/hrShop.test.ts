import { describe, expect, it } from 'vitest';
import type { HrPermission, ShopAccess } from '@inventory-platform/access';
import type { DashboardMenuGroup } from '@inventory-platform/routing';
import { hrShopHome, isHrShop, isHrShopPath, keepHrShopMenu } from './hrShop';

function access(permissions: HrPermission[], employeeId: string | null = null): ShopAccess {
  return { role: 'MANAGER', modules: {}, team: {}, hr: { permissions, employeeId } } as ShopAccess;
}

const item = (path: string) => ({ path, label: path, icon: 'circle' as const });

describe('isHrShop', () => {
  it('is true for the HR business type only', () => {
    expect(isHrShop('hr')).toBe(true);
    for (const other of ['medical', 'cafe', '', null, undefined]) {
      expect(isHrShop(other), String(other)).toBe(false);
    }
  });
});

describe('isHrShopPath', () => {
  it.each([
    '/dashboard/hr',
    '/dashboard/hr/attendance/month',
    '/dashboard/invitations',
    '/dashboard/my-invitations',
    '/dashboard/join-requests',
    '/dashboard/shop-users',
    '/dashboard/access-control',
    '/dashboard/shops',
    '/dashboard/profile',
    '/dashboard/plan-payment',
    '/dashboard/plan-payment/result',
    '/dashboard/plan-status',
    '/dashboard/referrals',
  ])('allows %s', (path) => {
    expect(isHrShopPath(path)).toBe(true);
  });

  it.each([
    '/dashboard',
    '/dashboard/',
    '/dashboard/scan-sell',
    '/dashboard/taxes',
    '/dashboard/hrx',
    '/dashboard/profile-extra',
    '/dashboard/a-module-added-later',
  ])('refuses %s', (path) => {
    expect(isHrShopPath(path)).toBe(false);
  });
});

describe('keepHrShopMenu', () => {
  it('keeps the allowed items in their order and drops groups left empty', () => {
    const groups: DashboardMenuGroup[] = [
      {
        id: 'overview',
        label: 'Overview',
        icon: 'layout-dashboard',
        items: [item('/dashboard'), item('/dashboard/shops'), item('/dashboard/profile')],
      },
      { id: 'taxation', label: 'Tax', icon: 'circle', items: [item('/dashboard/taxes')] },
      { id: 'hr', label: 'HR', icon: 'users', items: [item('/dashboard/hr/leave')] },
    ];
    expect(keepHrShopMenu(groups).map((g) => [g.id, g.items.map((i) => i.path)])).toEqual([
      ['overview', ['/dashboard/shops', '/dashboard/profile']],
      ['hr', ['/dashboard/hr/leave']],
    ]);
  });
});

describe('hrShopHome', () => {
  it('is Attendance for a login that may open it', () => {
    expect(hrShopHome(access(['VIEW_EMPLOYEES', 'VIEW_ATTENDANCE']))).toBe(
      '/dashboard/hr/attendance',
    );
  });

  it('is the first HR page the login may open otherwise', () => {
    expect(hrShopHome(access(['VIEW_EMPLOYEES', 'RUN_PAYROLL']))).toBe('/dashboard/hr/employees');
    expect(hrShopHome(access(['RUN_PAYROLL']))).toBe('/dashboard/hr/payroll');
    expect(hrShopHome(access([], 'emp-1'))).toBe('/dashboard/hr/me');
  });

  it('is Profile with no HR page, or when access could not be loaded', () => {
    expect(hrShopHome(access([]))).toBe('/dashboard/profile');
    expect(hrShopHome(null)).toBe('/dashboard/profile');
    expect(hrShopHome(undefined)).toBe('/dashboard/profile');
  });
});
