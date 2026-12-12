/** Shops tour (spec guided-tour, wave 2). */
import { guideTarget, type PageGuideStep } from '@inventory-platform/routing';

export const SHOPS_GUIDE_ID = 'shops';

export const SHOPS_MARKS = {
  list: 'shops.list',
  add: 'shops.add',
} as const;

export const SHOPS_GUIDE_STEPS: PageGuideStep[] = [
  {
    target: guideTarget(SHOPS_MARKS.list),
    title: 'Your shops',
    body: 'Every shop you own or work in. The highlighted one is the shop you are working in now; switch to another at any time.',
  },
  {
    target: guideTarget(SHOPS_MARKS.add),
    title: 'Another branch?',
    body: 'Add a new shop here. Each shop keeps its own stock, sales and staff.',
  },
];
