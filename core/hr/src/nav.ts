import type { NavContribution } from '@inventory-platform/routing';

/**
 * Sidebar nav items owned by the HR domain.
 * Not wired into `plugins/registry/src/composed-nav.ts` yet (task 15.2 adds it after `team`
 * and adds per-item access gating in `platform/shell/src/lib/accessNav.ts`).
 * Wired since run F2. Only items whose pages exist are listed, so the sidebar never links to a
 * missing route; `accessNav.ts` already gates every HR path from the design table.
 */
export const hrNav: NavContribution = {
  groupId: 'hr',
  label: 'HR',
  icon: 'users',
  items: [
    { path: '/dashboard/hr/employees', label: 'Employees', icon: 'contact' },
    // Attendance and its requests need the BIOMETRIC_ATTENDANCE plan feature (locked, not hidden).
    {
      path: '/dashboard/hr/attendance',
      label: 'Attendance',
      icon: 'calendar',
      requiresFeature: 'BIOMETRIC_ATTENDANCE',
    },
    // Requests from the Stockkart Team app to mark a day (MARK_ATTENDANCE, see accessNav.ts).
    {
      path: '/dashboard/hr/attendance/requests',
      label: 'Attendance requests',
      icon: 'inbox',
      requiresFeature: 'BIOMETRIC_ATTENDANCE',
    },
    { path: '/dashboard/hr/leave', label: 'Leave', icon: 'inbox' },
    // Notices to staff in the Stockkart Team app (SEND_NOTICES, see accessNav.ts).
    { path: '/dashboard/hr/notices', label: 'Notices', icon: 'megaphone' },
    // Run F4: payroll and advances pages exist now.
    // Payroll and advances need the SALARY plan feature.
    {
      path: '/dashboard/hr/payroll',
      label: 'Payroll',
      icon: 'circle-dollar-sign',
      requiresFeature: 'SALARY',
    },
    {
      path: '/dashboard/hr/advances',
      label: 'Advances',
      icon: 'credit-card',
      requiresFeature: 'SALARY',
    },
    // Run F5: My HR; `accessNav.ts` shows it only when `hr.employeeId` is set.
    { path: '/dashboard/hr/me', label: 'My HR', icon: 'user' },
    // HR settings (same section as the Profile → HR tab); read-only without MANAGE_SETTINGS.
    { path: '/dashboard/hr/settings', label: 'Settings', icon: 'settings' },
  ],
};
