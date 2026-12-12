/** Entry Estimate list tour (spec guided-tour, wave 1). */
import { guideTarget, type PageGuideStep } from '@inventory-platform/routing';

export const ENTRY_ESTIMATES_GUIDE_ID = 'entry-estimates';

export const ENTRY_ESTIMATES_MARKS = {
  create: 'entry-estimates.new',
  status: 'entry-estimates.status',
  list: 'entry-estimates.list',
} as const;

export const ENTRY_ESTIMATES_GUIDE_STEPS: PageGuideStep[] = [
  {
    target: guideTarget(ENTRY_ESTIMATES_MARKS.create),
    title: 'New entry estimate',
    body: 'Draft a stock-in before the vendor’s bill is final. It opens the Product Entry form.',
  },
  {
    target: guideTarget(ENTRY_ESTIMATES_MARKS.status),
    title: 'Where each draft is',
    body: 'Open drafts can be edited. Locked ones are frozen. Converted ones were added to stock on Product Entry.',
  },
  {
    target: guideTarget(ENTRY_ESTIMATES_MARKS.list),
    title: 'Your drafts',
    body: 'Edit or lock a draft, or convert it into a vendor bill to add the stock. Awaiting conversion means it is locked and ready.',
  },
];
