/** Price edit tour (spec guided-tour, wave 6). Marks are `data-guide` names on PriceEditPage. */
import { guideTarget, type PageGuideStep } from '@inventory-platform/routing';

export const PRICE_EDIT_GUIDE_ID = 'price-edit';

export const PRICE_EDIT_MARKS = {
  prices: 'price-edit.prices',
  rates: 'price-edit.rates',
  default: 'price-edit.default',
  save: 'price-edit.save',
} as const;

export const PRICE_EDIT_GUIDE_STEPS: PageGuideStep[] = [
  {
    target: guideTarget(PRICE_EDIT_MARKS.prices),
    title: 'Prices and tax',
    body: 'PTR, MRP and PTS for this batch of stock, plus any extra sale discount and its GST.',
  },
  {
    target: guideTarget(PRICE_EDIT_MARKS.rates),
    title: 'Custom rates',
    body: 'Named prices, such as a wholesale rate. Saving replaces the whole list, so keep every rate you still need.',
  },
  {
    target: guideTarget(PRICE_EDIT_MARKS.default),
    title: 'Default rate',
    body: 'The rate the counter uses unless someone picks another.',
  },
  {
    target: guideTarget(PRICE_EDIT_MARKS.save),
    title: 'Save',
    body: 'Saves every change on this page at once. Back leaves without saving.',
  },
];
