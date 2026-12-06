import { describe, expect, it } from 'vitest';
import type { NavContribution } from '@inventory-platform/routing';
import { mergeNavContributions } from '@inventory-platform/routing';
import {
  lockedPlanFeatureForPath,
  markPlanLockedMenuGroups,
  planFeatureForPath,
} from './planEntitlementNav';

const contributions: NavContribution[] = [
  {
    groupId: 'products',
    label: 'Products',
    icon: 'package',
    items: [
      { path: '/dashboard/product-search', label: 'Product Search', icon: 'search' },
      {
        path: '/dashboard/barcodes',
        label: 'Barcodes',
        icon: 'barcode',
        requiresFeature: 'BARCODE_GENERATOR',
      },
    ],
  },
  {
    groupId: 'credit',
    label: 'Credit',
    icon: 'handshake',
    requiresFeature: 'CREDIT_BALANCE',
    items: [{ path: '/dashboard/credit', label: 'Credit balances', icon: 'handshake' }],
  },
  {
    groupId: 'accounting',
    label: 'Accounting',
    icon: 'book-open',
    requiresFeature: 'ACCOUNTING',
    items: [
      { path: '/dashboard/accounting', label: 'Overview', icon: 'layout-dashboard' },
      { path: '/dashboard/accounting/ledger', label: 'Ledger', icon: 'book-open' },
    ],
  },
];
const groups = mergeNavContributions(contributions, ['products', 'credit', 'accounting']);
const enforcing = { enforcement: 'ENFORCE' as const, features: ['CREDIT_BALANCE'] };

describe('planFeatureForPath', () => {
  it('reads the feature from the nav item, group-level features included', () => {
    expect(planFeatureForPath(groups, '/dashboard/barcodes')).toBe('BARCODE_GENERATOR');
    expect(planFeatureForPath(groups, '/dashboard/accounting')).toBe('ACCOUNTING');
    expect(planFeatureForPath(groups, '/dashboard/credit')).toBe('CREDIT_BALANCE');
  });

  it('covers paths under a gated item', () => {
    expect(planFeatureForPath(groups, '/dashboard/accounting/journal/new')).toBe('ACCOUNTING');
  });

  it('does not match a path that only shares a prefix', () => {
    expect(planFeatureForPath(groups, '/dashboard/credit-notes')).toBeNull();
    expect(planFeatureForPath(groups, '/dashboard/product-search')).toBeNull();
    expect(planFeatureForPath(groups, '/dashboard/overview')).toBeNull();
  });
});

describe('lockedPlanFeatureForPath', () => {
  it('names the missing feature only when enforcing', () => {
    expect(lockedPlanFeatureForPath(groups, '/dashboard/accounting/ledger', enforcing)).toBe(
      'ACCOUNTING',
    );
    expect(lockedPlanFeatureForPath(groups, '/dashboard/barcodes', enforcing)).toBe(
      'BARCODE_GENERATOR',
    );
    expect(lockedPlanFeatureForPath(groups, '/dashboard/credit', enforcing)).toBeNull();
    expect(lockedPlanFeatureForPath(groups, '/dashboard/overview', enforcing)).toBeNull();
    expect(lockedPlanFeatureForPath(groups, '/dashboard/accounting', null)).toBeNull();
    expect(
      lockedPlanFeatureForPath(groups, '/dashboard/accounting', {
        enforcement: 'LOG_ONLY',
        features: [],
      }),
    ).toBeNull();
  });
});

describe('markPlanLockedMenuGroups', () => {
  it('keeps every group and item, marking the ones the plan lacks', () => {
    const marked = markPlanLockedMenuGroups(groups, enforcing);
    expect(marked.map((g) => g.id)).toEqual(['products', 'credit', 'accounting']);
    const locked = marked.flatMap((g) => g.items.filter((i) => i.planLocked).map((i) => i.path));
    expect(locked).toEqual([
      '/dashboard/barcodes',
      '/dashboard/accounting',
      '/dashboard/accounting/ledger',
    ]);
  });

  it('marks nothing when the backend is not enforcing', () => {
    const marked = markPlanLockedMenuGroups(groups, { enforcement: 'LOG_ONLY', features: [] });
    expect(marked).toEqual(groups);
  });
});
