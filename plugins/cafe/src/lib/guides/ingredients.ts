/** Ingredient Search tour (spec guided-tour, wave 5). Points at the card buttons, never presses them. */
import { guideTarget, type PageGuideStep } from '@inventory-platform/routing';

export const CAFE_INGREDIENTS_GUIDE_ID = 'cafe-ingredients';

export const CAFE_INGREDIENTS_MARKS = {
  search: 'cafe-ingredients.search',
  links: 'cafe-ingredients.links',
  results: 'cafe-ingredients.results',
  actions: 'cafe-ingredients.actions',
} as const;

export const CAFE_INGREDIENTS_GUIDE_STEPS: PageGuideStep[] = [
  {
    target: guideTarget(CAFE_INGREDIENTS_MARKS.search),
    title: 'Find an ingredient',
    body: 'Search by name or barcode, then press Search.',
  },
  {
    target: guideTarget(CAFE_INGREDIENTS_MARKS.results),
    title: 'Results',
    body: 'Each card shows an ingredient with its stock and price. Low stock is marked on the card.',
  },
  {
    target: guideTarget(CAFE_INGREDIENTS_MARKS.actions),
    title: 'View or sell',
    body: 'View Details opens the full record. Add to order puts one on the current order, for items sold as they are.',
  },
  {
    target: guideTarget(CAFE_INGREDIENTS_MARKS.links),
    title: 'Add or correct stock',
    body: 'New stock is added in Ingredient Registration. Past fixes are listed under correction history.',
  },
];
