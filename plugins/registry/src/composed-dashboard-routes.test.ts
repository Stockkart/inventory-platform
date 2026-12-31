// @vitest-environment node
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { DASHBOARD_ROUTE_ENTRIES } from './composed-dashboard-routes';

describe('composed dashboard routes', () => {
  it('opens each path once, and My Plan through the registry', () => {
    const paths = DASHBOARD_ROUTE_ENTRIES.map((entry) => entry.path);
    expect(new Set(paths).size).toBe(paths.length);

    const plan = DASHBOARD_ROUTE_ENTRIES.find((entry) => entry.path === 'plan-status');
    expect(plan?.file).toContain('plugins/registry/src/routes/plan-status.tsx');
    const appDir = resolve(import.meta.dirname, '../../../apps/inventory/app');
    expect(existsSync(resolve(appDir, plan?.file ?? ''))).toBe(true);
  });
});
