/**
 * Employee page tour: one step per tab, each opened in turn (spec guided-tour, wave 6). Only the
 * tabs this user's role allows are on the page; the others drop out.
 */
import { guideTarget, type PageGuideStep } from '@inventory-platform/routing';
import { tabListTarget } from './shared';

export const HR_EMPLOYEE_GUIDE_ID = 'hr-employee';

export const HR_EMPLOYEE_MARKS = {
  header: 'hr-employee.header',
  tabs: 'hr-employee.tabs',
} as const;

export type HrEmployeeTab = 'profile' | 'salary' | 'attendance' | 'leave' | 'advances' | 'payslips';

/** The open tab's panel. The tabs Box carries the open tab id, so each step finds its own tab. */
export function hrEmployeePanelTarget(tab: HrEmployeeTab): string {
  return `${guideTarget(HR_EMPLOYEE_MARKS.tabs)}[data-employee-tab="${tab}"] [role="tabpanel"]`;
}

export function hrEmployeeGuideSteps(page: {
  showTab: (tab: HrEmployeeTab) => void;
}): PageGuideStep[] {
  const tab = (id: HrEmployeeTab, title: string, body: string): PageGuideStep => ({
    target: hrEmployeePanelTarget(id),
    title,
    body,
    prepare: () => page.showTab(id),
  });
  return [
    {
      target: guideTarget(HR_EMPLOYEE_MARKS.header),
      title: 'Who this is',
      body: 'Their name, employee code and whether they still work here.',
    },
    {
      target: tabListTarget(HR_EMPLOYEE_MARKS.tabs),
      title: 'Everything about them',
      body: 'Details, pay, attendance, leave, advances and payslips, one tab each. You see the tabs your role allows.',
      prepare: () => page.showTab('profile'),
    },
    tab(
      'profile',
      'Profile',
      'Contact details, working hours and pay. Edit details changes them, and Login links their own sign-in.',
    ),
    tab(
      'salary',
      'Salary',
      'Their pay and its history. A change takes effect from the month you choose.',
    ),
    tab(
      'attendance',
      'Attendance',
      'Their month on a calendar, with totals. Pick another month above it.',
    ),
    tab(
      'leave',
      'Leave',
      'Days left of each leave type and their requests. Record leave enters leave for them.',
    ),
    tab(
      'advances',
      'Advances',
      'Money given ahead of salary, what has been taken back so far, and the statement.',
    ),
    tab('payslips', 'Payslips', 'One payslip per finalised month. Download saves the PDF.'),
  ];
}
