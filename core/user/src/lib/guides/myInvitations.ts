/** My Invitations tour (spec guided-tour, wave 2). */
import { guideTarget, type PageGuideStep } from '@inventory-platform/routing';

export const MY_INVITATIONS_GUIDE_ID = 'my-invitations';

export const MY_INVITATIONS_MARKS = {
  list: 'my-invitations.list',
} as const;

export const MY_INVITATIONS_GUIDE_STEPS: PageGuideStep[] = [
  {
    target: guideTarget(MY_INVITATIONS_MARKS.list),
    title: 'Invitations to you',
    body: 'Shops that invited you show here. Accept one to join that shop; you start working in it straight away.',
  },
];
