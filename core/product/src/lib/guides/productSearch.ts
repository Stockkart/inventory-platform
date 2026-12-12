/** Product Search tour (spec guided-tour, wave 1). */
import { guideTarget, type PageGuideStep } from '@inventory-platform/routing';

export const PRODUCT_SEARCH_GUIDE_ID = 'product-search';

export const PRODUCT_SEARCH_MARKS = {
  search: 'product-search.search',
  filters: 'product-search.filters',
  results: 'product-search.results',
} as const;

export const PRODUCT_SEARCH_GUIDE_STEPS: PageGuideStep[] = [
  {
    target: guideTarget(PRODUCT_SEARCH_MARKS.search),
    title: 'Search your stock',
    body: 'Type a name, company, barcode, HSN or batch, then press Search. Turn on Include dump stock to see items with none left.',
  },
  {
    target: guideTarget(PRODUCT_SEARCH_MARKS.filters),
    title: 'Narrow it down',
    body: 'Filter by any product detail; filters in use show as chips you can remove. Sort is on the right.',
  },
  {
    target: guideTarget(PRODUCT_SEARCH_MARKS.results),
    title: 'Results',
    body: 'Each card is one product with its stock and price. View details to see or edit it; Add to cart puts it on a bill or estimate.',
  },
];
