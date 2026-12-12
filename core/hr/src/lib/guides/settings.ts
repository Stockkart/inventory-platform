/**
 * HR settings tour, on HR → Settings only (spec guided-tour, wave 4). The same section is the
 * Profile → HR tab, which has its own one-step mention in the Profile tour. Each tab is opened in
 * turn; nothing is saved.
 */
import { guideTarget, type PageGuideStep } from '@inventory-platform/routing';
import { tabListTarget } from './shared';

export const HR_SETTINGS_GUIDE_ID = 'hr-settings';

export const HR_SETTINGS_MARKS = {
  tabs: 'hr-settings.tabs',
  hours: 'hr-settings.hours',
  capture: 'hr-settings.capture',
  holidays: 'hr-settings.holidays',
  leaveYear: 'hr-settings.leave-year',
  leaveTypes: 'hr-settings.leave-types',
  pay: 'hr-settings.pay',
  deductions: 'hr-settings.deductions',
  roles: 'hr-settings.roles',
} as const;

export type HrSettingsGuideTab = 'attendance' | 'leave' | 'payroll' | 'roles';

export function hrSettingsGuideSteps(page: {
  showTab: (tab: HrSettingsGuideTab) => void;
}): PageGuideStep[] {
  const attendance = () => page.showTab('attendance');
  const leave = () => page.showTab('leave');
  const payroll = () => page.showTab('payroll');
  return [
    {
      target: tabListTarget(HR_SETTINGS_MARKS.tabs),
      title: 'HR settings',
      body: 'Rules for attendance, leave and pay, one tab each. Each card saves on its own.',
      prepare: attendance,
    },
    {
      target: guideTarget(HR_SETTINGS_MARKS.hours),
      title: 'Days and hours',
      body: 'Weekly off days, opening hours, when someone counts as late, and what counts as a half day.',
      prepare: attendance,
    },
    {
      target: guideTarget(HR_SETTINGS_MARKS.capture),
      title: 'How staff check in',
      body: 'Let staff check in with the Stockkart Team app, only inside the shop if you like. Marking by hand always works.',
      prepare: attendance,
    },
    {
      target: guideTarget(HR_SETTINGS_MARKS.holidays),
      title: 'Holidays',
      body: 'Paid days off for everyone, filled in on the attendance register. Add them yourself or from an Excel file.',
      prepare: attendance,
    },
    {
      target: guideTarget(HR_SETTINGS_MARKS.leaveYear),
      title: 'Leave year',
      body: 'The month each year of leave balances starts.',
      prepare: leave,
    },
    {
      target: guideTarget(HR_SETTINGS_MARKS.leaveTypes),
      title: 'Leave types',
      body: 'Kinds of leave, paid or unpaid, with the days each person gets a year. A switched-off type takes no new leave.',
      prepare: leave,
    },
    {
      target: guideTarget(HR_SETTINGS_MARKS.pay),
      title: 'Pay rules',
      body: 'Overtime, how a day’s pay is worked out, the day the salary month starts, and the review window.',
      prepare: payroll,
    },
    {
      target: guideTarget(HR_SETTINGS_MARKS.deductions),
      title: 'Salary split and deductions',
      body: 'Split salaries into Basic, HRA and allowances, and switch on PF, ESI and professional tax.',
      prepare: payroll,
    },
    {
      target: guideTarget(HR_SETTINGS_MARKS.roles),
      title: 'Who can do what',
      body: 'For the owner: choose which staff roles can see or change each part of HR.',
      prepare: () => page.showTab('roles'),
    },
  ];
}
