/** Join Requests tour (spec guided-tour, wave 2). */
import { guideTarget, type PageGuideStep } from '@inventory-platform/routing';

export const JOIN_REQUESTS_GUIDE_ID = 'join-requests';

export const JOIN_REQUESTS_MARKS = {
  list: 'join-requests.list',
} as const;

export const JOIN_REQUESTS_GUIDE_STEPS: PageGuideStep[] = [
  {
    target: guideTarget(JOIN_REQUESTS_MARKS.list),
    title: 'People asking to join',
    body: 'Someone asked to join your shop with a role. Approve to add them or reject; approving uses one user seat.',
  },
];
