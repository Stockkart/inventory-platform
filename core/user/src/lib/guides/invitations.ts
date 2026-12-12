/** Invitations tour (spec guided-tour, wave 2). */
import { guideTarget, type PageGuideStep } from '@inventory-platform/routing';

export const INVITATIONS_GUIDE_ID = 'invitations';

export const INVITATIONS_MARKS = {
  invite: 'invitations.invite',
  list: 'invitations.list',
} as const;

export const INVITATIONS_GUIDE_STEPS: PageGuideStep[] = [
  {
    target: guideTarget(INVITATIONS_MARKS.invite),
    title: 'Invite someone',
    body: 'Enter the email of their StockKart account and pick a role. They have 14 days to accept; only the owner can send invites.',
  },
  {
    target: guideTarget(INVITATIONS_MARKS.list),
    title: 'Sent invitations',
    body: 'See which invites are pending, accepted, rejected or expired.',
  },
];
