import { describe, expect, it } from 'vitest';
import { hrNav } from './nav';
import { hrRoutes } from './routes';

describe('HR nav', () => {
  it('lists Settings last, with its own route', () => {
    expect(hrNav.items.at(-1)).toEqual({
      path: '/dashboard/hr/settings',
      label: 'Settings',
      icon: 'settings',
    });
    expect(
      hrRoutes.children?.some((r) => r.path === 'settings' && r.file === 'routes/settings.tsx'),
    ).toBe(true);
  });

  it('puts salary screens under SALARY and attendance screens under BIOMETRIC_ATTENDANCE', () => {
    const featureOf = (path: string) => hrNav.items.find((i) => i.path === path)?.requiresFeature;
    expect(featureOf('/dashboard/hr/payroll')).toBe('SALARY');
    expect(featureOf('/dashboard/hr/advances')).toBe('SALARY');
    expect(featureOf('/dashboard/hr/attendance')).toBe('BIOMETRIC_ATTENDANCE');
    expect(featureOf('/dashboard/hr/attendance/requests')).toBe('BIOMETRIC_ATTENDANCE');
  });

  it('leaves the screens every plan has open', () => {
    const open = ['employees', 'leave', 'notices', 'me', 'settings'].map(
      (name) => hrNav.items.find((i) => i.path === `/dashboard/hr/${name}`)?.requiresFeature,
    );
    expect(open).toEqual([undefined, undefined, undefined, undefined, undefined]);
  });
});
