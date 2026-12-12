/** Payroll tour (spec guided-tour, wave 4). Points at Start payroll, never presses it. */
import { guideTarget, type PageGuideStep } from '@inventory-platform/routing';

export const HR_PAYROLL_GUIDE_ID = 'hr-payroll';

export const HR_PAYROLL_MARKS = {
  month: 'hr-payroll.month',
  action: 'hr-payroll.action',
  months: 'hr-payroll.months',
} as const;

export const HR_PAYROLL_GUIDE_STEPS: PageGuideStep[] = [
  {
    target: guideTarget(HR_PAYROLL_MARKS.month),
    title: 'Pick the month',
    body: 'The salary month to work on. The line under it shows its exact dates.',
  },
  {
    target: guideTarget(HR_PAYROLL_MARKS.action),
    title: 'Start or open',
    body: 'Start works out each person’s pay from the month’s attendance. Once started, Open lets you check, pay and finalise it.',
  },
  {
    target: guideTarget(HR_PAYROLL_MARKS.months),
    title: 'Months',
    body: 'Draft can still change and Finalised is locked. Months are finalised oldest first, and a draft says which to finish first.',
  },
];
