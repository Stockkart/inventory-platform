/** Attendance requests tour (spec guided-tour, wave 4). Points at Approve / Reject, never opens them. */
import { guideTarget, type PageGuideStep } from '@inventory-platform/routing';

export const HR_ATTENDANCE_REQUESTS_GUIDE_ID = 'hr-attendance-requests';

export const HR_ATTENDANCE_REQUESTS_MARKS = {
  status: 'hr-attendance-requests.status',
  list: 'hr-attendance-requests.list',
  decide: 'hr-attendance-requests.decide',
} as const;

export const HR_ATTENDANCE_REQUESTS_GUIDE_STEPS: PageGuideStep[] = [
  {
    target: guideTarget(HR_ATTENDANCE_REQUESTS_MARKS.list),
    title: 'Requests to mark a day',
    body: 'Staff who could not check in with the Stockkart Team app ask you here. Each shows the times asked and why.',
  },
  {
    target: guideTarget(HR_ATTENDANCE_REQUESTS_MARKS.status),
    title: 'Waiting first',
    body: 'Requests waiting for you show first. Approved, Rejected and All show the ones already decided.',
  },
  {
    target: guideTarget(HR_ATTENDANCE_REQUESTS_MARKS.decide),
    title: 'Approve or reject',
    body: 'Approve lets you correct the times, then marks the day. Reject sends your note back to the worker.',
  },
];
