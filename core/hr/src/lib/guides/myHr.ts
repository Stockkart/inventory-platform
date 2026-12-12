/** My HR tour, for staff linked to an employee (spec guided-tour, wave 4). */
import { guideTarget, type PageGuideStep } from '@inventory-platform/routing';

export const HR_ME_GUIDE_ID = 'hr-me';

export const HR_ME_MARKS = {
  pairing: 'hr-me.pairing',
  profile: 'hr-me.profile',
  attendance: 'hr-me.attendance',
  leave: 'hr-me.leave',
  payslips: 'hr-me.payslips',
} as const;

export const HR_ME_GUIDE_STEPS: PageGuideStep[] = [
  {
    target: guideTarget(HR_ME_MARKS.profile),
    title: 'Your details',
    body: 'Your name, code, job title, pay and how you are paid, as the shop has them.',
  },
  {
    target: guideTarget(HR_ME_MARKS.pairing),
    title: 'Attendance app',
    body: 'Pair your own phone to check in and out with your fingerprint or face.',
  },
  {
    target: guideTarget(HR_ME_MARKS.attendance),
    title: 'My attendance',
    body: 'Pick a month to see each day you were marked present, absent, on leave or off.',
  },
  {
    target: guideTarget(HR_ME_MARKS.leave),
    title: 'My leave',
    body: 'Days left of each leave type and your requests. Ask for leave sends a new request.',
  },
  {
    target: guideTarget(HR_ME_MARKS.payslips),
    title: 'My payslips',
    body: 'One payslip per finalised month, with your take-home pay and whether it is paid.',
  },
];
