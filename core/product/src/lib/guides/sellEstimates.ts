/** Sell Estimate list tour (spec guided-tour, wave 1). */
import { guideTarget, type PageGuideStep } from '@inventory-platform/routing';

export const SELL_ESTIMATES_GUIDE_ID = 'sell-estimates';

export const SELL_ESTIMATES_MARKS = {
  create: 'sell-estimates.new',
  status: 'sell-estimates.status',
  search: 'sell-estimates.search',
  list: 'sell-estimates.list',
} as const;

export const SELL_ESTIMATES_GUIDE_STEPS: PageGuideStep[] = [
  {
    target: guideTarget(SELL_ESTIMATES_MARKS.create),
    title: 'New estimate',
    body: 'Make a quote for a customer. It opens the selling screen in estimate mode; nothing is sold yet.',
  },
  {
    target: guideTarget(SELL_ESTIMATES_MARKS.status),
    title: 'Where each estimate is',
    body: 'Open ones can still be changed. Locked ones are final and can be printed. Converted ones became real sales.',
  },
  {
    target: guideTarget(SELL_ESTIMATES_MARKS.search),
    title: 'Find an estimate',
    body: 'Search by estimate number, or the customer’s name, phone or email.',
  },
  {
    target: guideTarget(SELL_ESTIMATES_MARKS.list),
    title: 'Your estimates',
    body: 'Edit, lock, print, or convert one into a sale when the customer agrees. Estimate-only items cannot be converted.',
  },
];
