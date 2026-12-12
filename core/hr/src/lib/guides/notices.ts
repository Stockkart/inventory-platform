/** Notices tour (spec guided-tour, wave 4). Points at New notice and Details, never opens them. */
import { guideTarget, type PageGuideStep } from '@inventory-platform/routing';

export const HR_NOTICES_GUIDE_ID = 'hr-notices';

export const HR_NOTICES_MARKS = {
  create: 'hr-notices.create',
  list: 'hr-notices.list',
  details: 'hr-notices.details',
} as const;

export const HR_NOTICES_GUIDE_STEPS: PageGuideStep[] = [
  {
    target: guideTarget(HR_NOTICES_MARKS.create),
    title: 'New notice',
    body: 'Write a message for everyone or for chosen staff; they read it in the Stockkart Team app. Important keeps it on top until read.',
  },
  {
    target: guideTarget(HR_NOTICES_MARKS.list),
    title: 'Sent notices',
    body: 'Who each notice went to, how many have read it, and when it was sent.',
  },
  {
    target: guideTarget(HR_NOTICES_MARKS.details),
    title: 'Details',
    body: 'See exactly who has read it. You can also withdraw a notice from there.',
  },
];
