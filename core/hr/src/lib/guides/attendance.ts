/** Attendance (daily register) tour (spec guided-tour, wave 4). Never presses Mark all or Save. */
import { guideTarget, type PageGuideStep } from '@inventory-platform/routing';

export const HR_ATTENDANCE_GUIDE_ID = 'hr-attendance';

export const HR_ATTENDANCE_MARKS = {
  date: 'hr-attendance.date',
  month: 'hr-attendance.month',
  markAll: 'hr-attendance.mark-all',
  filters: 'hr-attendance.filters',
  register: 'hr-attendance.register',
  save: 'hr-attendance.save',
} as const;

export const HR_ATTENDANCE_GUIDE_STEPS: PageGuideStep[] = [
  {
    target: guideTarget(HR_ATTENDANCE_MARKS.date),
    title: 'Pick the day',
    body: 'Today shows first. Step back to fix an earlier day; days after today cannot be marked.',
  },
  {
    target: guideTarget(HR_ATTENDANCE_MARKS.register),
    title: 'Mark each person',
    body: 'Pick P, A, Half-day or Leave for each person. Times are optional, and chips flag anything odd, like Late.',
  },
  {
    target: guideTarget(HR_ATTENDANCE_MARKS.filters),
    title: 'Filter the list',
    body: 'Show only days marked by hand, from My HR or from the attendance app, or only flagged ones.',
  },
  {
    target: guideTarget(HR_ATTENDANCE_MARKS.save),
    title: 'Save together',
    body: 'Nothing is kept until you press Save. Discard changes throws away what you have not saved.',
  },
  {
    target: guideTarget(HR_ATTENDANCE_MARKS.markAll),
    title: 'Mark all present',
    body: 'Marks everyone still unmarked as Present and saves it straight away. Save your own changes first.',
  },
  {
    target: guideTarget(HR_ATTENDANCE_MARKS.month),
    title: 'Month register',
    body: 'The whole month at once, with each person’s totals.',
  },
];
