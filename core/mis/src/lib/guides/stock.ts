/** Stock MIS tour (spec guided-tour, wave 3). */
import { guideTarget, type PageGuideStep } from '@inventory-platform/routing';

export const MIS_STOCK_GUIDE_ID = 'mis-stock';

export const MIS_STOCK_MARKS = {
  search: 'mis-stock.search',
  flags: 'mis-stock.flags',
  export: 'mis-stock.export',
  totals: 'mis-stock.totals',
  lots: 'mis-stock.lots',
} as const;

export const MIS_STOCK_GUIDE_STEPS: PageGuideStep[] = [
  {
    target: guideTarget(MIS_STOCK_MARKS.search),
    title: 'Find stock',
    body: 'Search by product name, barcode or lot, then press Search.',
  },
  {
    target: guideTarget(MIS_STOCK_MARKS.flags),
    title: 'Low or dead stock',
    body: 'Tick Low stock to see what needs reordering, or Dead stock to see what is not selling.',
  },
  {
    target: guideTarget(MIS_STOCK_MARKS.export),
    title: 'Download',
    body: 'Save the list as Excel or PDF, for a stock check or your accountant.',
  },
  {
    target: guideTarget(MIS_STOCK_MARKS.totals),
    title: 'Stock value',
    body: 'How many lots you hold, what they cost you, what they would sell for, and how many are low or dead.',
  },
  {
    target: guideTarget(MIS_STOCK_MARKS.lots),
    title: 'Every lot',
    body: 'Each batch on hand with its cost, selling price and total value. Flags mark low or dead stock.',
  },
];
