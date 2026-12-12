/** Pricing tour (spec guided-tour, wave 1). Marks are `data-guide` names on PricingPage. */
import { guideTarget, type PageGuideStep } from '@inventory-platform/routing';

export const PRICING_GUIDE_ID = 'pricing';

export const PRICING_MARKS = {
  search: 'pricing.search',
  table: 'pricing.table',
  edit: 'pricing.edit',
} as const;

export const PRICING_GUIDE_STEPS: PageGuideStep[] = [
  {
    target: guideTarget(PRICING_MARKS.search),
    title: 'Find a product',
    body: 'Search by name, company or barcode.',
  },
  {
    target: guideTarget(PRICING_MARKS.table),
    title: 'Your prices',
    body: 'Selling is the price charged at the counter, next to MRP and any delivery charge. No pricing marks older items without a price record.',
  },
  {
    target: guideTarget(PRICING_MARKS.edit),
    title: 'Change a price',
    body: 'Edit price opens the price editor, where you set rates, discounts and which rate the counter uses by default.',
  },
];
