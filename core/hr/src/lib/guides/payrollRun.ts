/**
 * Payroll month tour (spec guided-tour, wave 6). The buttons depend on the month's status and the
 * user's role, so only the ones on the page are shown. None of them is pressed.
 */
import { guideTarget, type PageGuideStep } from '@inventory-platform/routing';

export const HR_PAYROLL_RUN_GUIDE_ID = 'hr-payroll-run';

export const HR_PAYROLL_RUN_MARKS = {
  title: 'hr-payroll-run.title',
  recalculate: 'hr-payroll-run.recalculate',
  finalise: 'hr-payroll-run.finalise',
  pay: 'hr-payroll-run.pay',
  email: 'hr-payroll-run.email',
  reopen: 'hr-payroll-run.reopen',
  totals: 'hr-payroll-run.totals',
  lines: 'hr-payroll-run.lines',
} as const;

export const HR_PAYROLL_RUN_GUIDE_STEPS: PageGuideStep[] = [
  {
    target: guideTarget(HR_PAYROLL_RUN_MARKS.title),
    title: 'This month’s payroll',
    body: 'The salary month and where it stands. Draft can still change; Finalised is locked.',
  },
  {
    target: guideTarget(HR_PAYROLL_RUN_MARKS.totals),
    title: 'Totals',
    body: 'How many people, gross pay, deductions, advances taken back and the net pay for the month.',
  },
  {
    target: guideTarget(HR_PAYROLL_RUN_MARKS.lines),
    title: 'One line per person',
    body: 'Paid days, gross and net pay for each person. Click a name for the details; Check flags anything odd.',
  },
  {
    target: guideTarget(HR_PAYROLL_RUN_MARKS.recalculate),
    title: 'Recalculate',
    body: 'Works out pay again from the latest attendance. Use it after fixing marks or leave.',
  },
  {
    target: guideTarget(HR_PAYROLL_RUN_MARKS.finalise),
    title: 'Submit and finalise',
    body: 'Locks the month’s attendance and records the salaries in your accounts. You are asked to confirm first.',
  },
  {
    target: guideTarget(HR_PAYROLL_RUN_MARKS.pay),
    title: 'Pay everyone',
    body: 'Record the salary payments still pending, and how they were paid.',
  },
  {
    target: guideTarget(HR_PAYROLL_RUN_MARKS.email),
    title: 'Email payslips',
    body: 'Send each person their payslip by email.',
  },
  {
    target: guideTarget(HR_PAYROLL_RUN_MARKS.reopen),
    title: 'Reopen',
    body: 'Unlocks a finalised month to fix it, with a reason. Undo its payments first.',
  },
];
