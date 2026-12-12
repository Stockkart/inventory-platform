/** Attendance month register tour (spec guided-tour, wave 6). */
import { guideTarget, type PageGuideStep } from '@inventory-platform/routing';

export const HR_ATTENDANCE_MONTH_GUIDE_ID = 'hr-attendance-month';

export const HR_ATTENDANCE_MONTH_MARKS = {
  month: 'hr-attendance-month.month',
  register: 'hr-attendance-month.register',
  totals: 'hr-attendance-month.totals',
  legend: 'hr-attendance-month.legend',
  filters: 'hr-attendance-month.filters',
  download: 'hr-attendance-month.download',
  daily: 'hr-attendance-month.daily',
} as const;

export const HR_ATTENDANCE_MONTH_GUIDE_STEPS: PageGuideStep[] = [
  {
    target: guideTarget(HR_ATTENDANCE_MONTH_MARKS.month),
    title: 'Pick the month',
    body: 'Choose a month to see everyone’s days at once.',
  },
  {
    target: guideTarget(HR_ATTENDANCE_MONTH_MARKS.register),
    title: 'The month at a glance',
    body: 'One row per person and one column per day. Click a day to see how it was marked.',
  },
  {
    target: guideTarget(HR_ATTENDANCE_MONTH_MARKS.totals),
    title: 'Totals',
    body: 'Present, half days, leave, absent, week-offs, holidays and unmarked days for each person.',
  },
  {
    target: guideTarget(HR_ATTENDANCE_MONTH_MARKS.legend),
    title: 'What the marks mean',
    body: 'P present, A absent, H half-day, L leave, W week-off and Ho holiday. A dot means they came in late.',
  },
  {
    target: guideTarget(HR_ATTENDANCE_MONTH_MARKS.filters),
    title: 'Filter by source',
    body: 'Show only days marked by hand, from My HR or from the attendance app.',
  },
  {
    target: guideTarget(HR_ATTENDANCE_MONTH_MARKS.download),
    title: 'Download Excel',
    body: 'Save the month as a spreadsheet, for payroll or your records.',
  },
  {
    target: guideTarget(HR_ATTENDANCE_MONTH_MARKS.daily),
    title: 'Daily register',
    body: 'Mark or change one day for everyone.',
  },
];
