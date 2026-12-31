// The tabs the app registers on Profile. Here because this package has a test setup and may
// import plugin-registry; only the Shop tab is built in, the rest opt in with `hrShops`.
import { describe, expect, it, vi } from 'vitest';
// The package's index also builds every route; this is the one module under test.
// eslint-disable-next-line @nx/enforce-module-boundaries
import { registerComposedProfileTabs } from '../../../../plugins/registry/src/profile-tabs';

const register = vi.hoisted(() => vi.fn());
// Only what registration reads; the sections render only when their tab is open.
vi.mock('@inventory-platform/user', () => ({
  registerProfileTab: register,
  useVouchersTabVisible: () => true,
}));
vi.mock('@inventory-platform/product', () => ({
  GRID_IDS: {},
  useRateRulesAvailable: () => true,
  canPrintOnDevice: () => true,
}));
vi.mock('@inventory-platform/hr', () => ({}));

describe('registerComposedProfileTabs', () => {
  it('lets only HR and Appearance into an HR-only shop, next to Shop', () => {
    registerComposedProfileTabs();
    const tabs = register.mock.calls.map(([tab]) => tab);
    expect(tabs.length).toBeGreaterThan(2);
    expect(tabs.filter((t) => t.hrShops).map((t) => t.id)).toEqual(['hr', 'appearance']);
  });
});
