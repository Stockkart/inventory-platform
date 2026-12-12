/** Vendor Money tour (spec guided-tour, wave 3). */
import { guideTarget, type PageGuideStep } from '@inventory-platform/routing';

export const MIS_VENDOR_MONEY_GUIDE_ID = 'mis-vendor-money';

export const MIS_VENDOR_MONEY_MARKS = {
  period: 'mis-vendor-money.period',
  filters: 'mis-vendor-money.filters',
  types: 'mis-vendor-money.types',
  export: 'mis-vendor-money.export',
  totals: 'mis-vendor-money.totals',
  list: 'mis-vendor-money.list',
} as const;

export const MIS_VENDOR_MONEY_GUIDE_STEPS: PageGuideStep[] = [
  {
    target: guideTarget(MIS_VENDOR_MONEY_MARKS.period),
    title: 'Pick a period',
    body: 'Today, this week or this month in one tap. Custom lets you type your own dates.',
  },
  {
    target: guideTarget(MIS_VENDOR_MONEY_MARKS.filters),
    title: 'Filter and search',
    body: 'Set the dates, pick a money type such as only credit, or search a vendor or bill number. Then press Search.',
  },
  {
    target: guideTarget(MIS_VENDOR_MONEY_MARKS.types),
    title: 'Kinds of entries',
    body: 'Untick purchases, payments, returns or the others to leave them out of the list.',
  },
  {
    target: guideTarget(MIS_VENDOR_MONEY_MARKS.export),
    title: 'Download',
    body: 'Save what you see as Excel or PDF, for your accountant or your records.',
  },
  {
    target: guideTarget(MIS_VENDOR_MONEY_MARKS.totals),
    title: 'Period totals',
    body: 'What you paid in cash, online and on credit in this period, and what you owe vendors in all today.',
  },
  {
    target: guideTarget(MIS_VENDOR_MONEY_MARKS.list),
    title: 'Transactions',
    body: 'One line per purchase, payment or return, with its cash, online and credit split and what is still due.',
  },
];
